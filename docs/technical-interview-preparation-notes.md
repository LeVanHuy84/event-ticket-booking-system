# 1. Project Summary

- Hệ thống backend cho Concert Ticket Booking Platform, tập trung vào browse concert, tạo booking, áp voucher, thanh toán mô phỏng, hủy booking chưa thanh toán và xử lý hết hạn booking.
- Business context: bài toán cốt lõi không phải “quản lý concert” mà là giữ đúng inventory và không oversell trong flash sale, đồng thời vẫn hỗ trợ operator review và can thiệp khi cần.
- Main problems cần giải quyết: concurrent booking, duplicate request, voucher abuse, payment timeout, expiration cleanup, và audit trạng thái booking.
- Scope đã implement: customer APIs, operator APIs, booking lifecycle, inventory reservation theo category, voucher validation, idempotency, async expiration jobs, booking status history, lightweight auth.
- Scope intentionally not implemented: real payment gateway, seat-level reservation, refund, notification system, OAuth, multi-region, analytics, advanced fraud detection, event sourcing/CQRS.

# 2. Architecture Overview

- Lựa chọn hiện tại là modular monolith trên NestJS thay vì microservice vì assignment này ưu tiên correctness, tốc độ phát triển, dễ debug, và transactional consistency hơn là tổ chức hệ thống theo distributed scale.
- Modular monolith hợp lý ở đây vì domain boundaries đã rõ: Auth, Concert, Booking, Voucher, Payment simulation, Redis, Queue. Có thể tách sau nếu load hoặc team structure thay đổi.
- Lý do không đi microservice ngay: overhead về infra, distributed transaction, eventual consistency, observability, và debug phức tạp hơn nhiều trong khi chưa cần thiết cho scope hiện tại.
- Request flow tổng quát: HTTP request vào API layer -> validate/authz -> Booking/Concert/Voucher module -> PostgreSQL transaction -> commit -> nếu cần thì enqueue BullMQ job -> trả response.
- Async processing chỉ dùng cho phần không cần kết quả tức thì: expire booking, restore inventory sau timeout, retry side effects, notification, audit side effects.
- Queue usage: BullMQ xử lý delayed jobs và retryable background work; queue không quyết định booking outcome, chỉ hỗ trợ cleanup và deferred work.
- Redis usage: idempotency cache, coordination tạm thời, short-lived checks, và hỗ trợ workload flash sale. Redis là optimization layer, không phải source of truth.

# 3. Database & Data Consistency

- Mindset thiết kế DB: PostgreSQL là truth layer cho mọi quyết định quan trọng. Mọi logic có thể làm sai inventory, voucher, hay booking state đều phải được chốt bằng transaction.
- Quan hệ chính: one concert -> many ticket categories; one category -> one inventory row; one booking -> many booking items; one booking -> one payment session; one booking -> nhiều status history rows; voucher -> many voucher usages.
- PostgreSQL được chọn vì ACID, row-level locking, unique constraints, và dễ bảo vệ invariant khi nhiều request cùng đụng vào hot row.
- Transaction strategy: booking create và payment/cancel/expire đều phải đi qua transaction nhỏ, rõ ràng, và commit một lần sau khi đã validate đủ điều kiện.
- Pessimistic locking: dùng row lock khi đọc inventory để tránh hai request cùng thấy một số lượng khả dụng rồi cùng trừ xuống.
- Concurrency handling: lock trên inventory row, re-check availability trong transaction, dùng unique constraint cho booking code / idempotency key / voucher usage để chặn duplicate ở tầng DB.
- Overselling prevention: chỉ một transaction được phép update inventory row tại một thời điểm; request sau phải chờ và nhìn thấy số lượng mới trước khi quyết định.
- Indexing strategy: ưu tiên lookup theo booking code, idempotency key, voucher code, booking status, ticket_category_id, user_id, và các foreign key hay dùng trong list/detail flow.
- Idempotency handling: Redis cho fast-path retry, PostgreSQL unique constraint làm safety net durable nếu Redis miss hoặc restart.

# 4. Booking Flow Deep Dive

## Create booking

1. Client gửi concertId, ticketCategoryId, quantity, optional voucherCode, optional idempotency key.
2. API check Redis để bắt duplicate request nhanh.
3. Start PostgreSQL transaction.
4. Lock inventory row bằng pessimistic lock.
5. Re-check available quantity; nếu không đủ thì reject sớm.
6. Validate voucher nếu có.
7. Trừ inventory, tạo booking, booking items, history, voucher usage reserve.
8. Commit transaction.
9. Sau commit mới enqueue expiration job vào BullMQ.
10. Lưu kết quả idempotency vào Redis và trả booking ở trạng thái pending payment.

## Reserve ticket

- Ticket không được “giữ” bằng logic app thuần túy; reservation phải đi cùng transaction với booking record.
- Điều này tránh tình trạng giữ ticket xong nhưng booking không được commit, hoặc commit booking nhưng inventory chưa trừ.

## Apply voucher

- Voucher được kiểm ngay trong transaction booking.
- Nếu hợp lệ, tạo record voucher usage ở trạng thái reserved để tránh hai request cùng claim một voucher.

## Payment flow

- Payment là mô phỏng nội bộ, không tích hợp gateway thật.
- Khi user pay, lock booking row, check status là PENDING_PAYMENT, chuyển sang PAID, ghi payment session, lưu history, commit.
- PAID là terminal state.

## Booking expiration

- Booking có deadline payment.
- BullMQ job chạy sau delay, nhưng worker phải re-read booking từ PostgreSQL trước khi làm gì.
- Nếu booking đã PAID thì exit; nếu vẫn pending thì restore inventory, release voucher, chuyển CANCELLED.

## Retry handling

- Retry chỉ an toàn khi worker/job idempotent.
- Job retry không được dựa vào payload cũ để quyết định state; luôn phải đọc state hiện tại từ DB.

## Failed booking handling

- Nếu fail trong transaction thì toàn bộ booking, inventory change, voucher reservation đều rollback.
- Nếu fail sau commit nhưng trước response, idempotency key và unique constraint giúp client retry không tạo booking mới.

## Race conditions cần nhớ khi trả lời interview

- Hai booking cùng lúc vào cùng inventory row.
- Payment đến đúng lúc expiration job chạy.
- Hai request duplicate cùng idempotency key ở hai app server.
- Voucher bị claim đồng thời bởi nhiều request.

## Trade-off

- Chọn transaction + row lock để correctness cao hơn throughput cực đại.
- Chấp nhận latency tăng nhẹ dưới flash sale để không oversell.
- Queue giúp giảm blocking nhưng không được thay thế transaction path.

# 5. Voucher & Flash Sale Handling

- Voucher validation gồm: active flag, starts_at/ends_at, quota tổng, per-user limit, và trạng thái usage hiện tại.
- Voucher abuse prevention dựa trên DB constraint + usage tracking per user, không dựa vào cache tạm.
- Atomic update: voucher usage reserve / used / released phải đi cùng booking transaction hoặc transaction chuyển trạng thái payment/expiration.
- Flash sale traffic concern lớn nhất là hot row contention trên inventory; hệ thống chịu tải bằng cách giữ critical section thật ngắn và làm phần không cần ngay thành async.
- Scalability concern: nếu traffic tăng quá mạnh, DB lock contention và connection pool sẽ là bottleneck đầu tiên, không phải controller hay HTTP layer.

# 6. Engineering Decisions & Trade-offs

| Decision | Why | Trade-off |
| --- | --- | --- |
| NestJS | Có module boundary rõ, DI tốt, hợp cho backend có nhiều domain và use case | Overhead framework lớn hơn code tối giản, nhưng đáng đổi để maintainability |
| PostgreSQL | ACID, row lock, unique constraint, source of truth cho booking correctness | Scale ngang khó hơn NoSQL, nhưng đổi lại correctness cao hơn |
| Redis | Idempotency cache, short-lived coordination, giảm tải request retry | Dễ lệch state nếu lạm dụng; không được xem là truth |
| BullMQ | Delayed job, retryable background work, cleanup sau timeout | Expiration là eventual chứ không tức thì; cần worker idempotent |
| Modular monolith | Dễ phát triển, dễ test, dễ debug, phù hợp team nhỏ và assignment | Không có autonomy như microservice, nhưng tránh distributed complexity |
| Swagger | Rõ API contract cho customer/operator flows | Cần giữ tài liệu đồng bộ với code |
| Docker | Dễ dựng local env, nhất quán cho review và test | Tốn thêm layer setup, nhưng giảm rủi ro môi trường |
| Polling vs Event-driven | Flow cốt lõi cần đơn giản, state quyết định bằng DB hơn là event stream | Ít realtime hơn, nhưng dễ kiểm soát hơn trong scope này |
| Sync vs Async | Sync cho quyết định booking; async cho cleanup, retry, notification | Async tạo eventual consistency, nhưng giảm blocking và dễ scale hơn |

# 7. Possible Interview Questions & Suggested Answers

## Kiến trúc

### Question: Tại sao không dùng microservice?
### Suggested Answer
- Vì problem này cần correctness và tốc độ delivery hơn là distributed autonomy.
- Modular monolith đủ để tách domain boundary rõ ràng, dễ debug, và giữ transaction đơn giản.
- Microservice lúc này sẽ kéo theo distributed transaction, observability, deploy phức tạp mà chưa mang lại lợi ích tương xứng.

### Question: Vì sao chọn NestJS?
### Suggested Answer
- NestJS hợp với backend domain-driven và có structure tốt cho module/service/guard/pipe.
- Nó giúp giữ codebase gọn và dễ mở rộng theo domain.
- Với assignment này, framework orchestration rõ ràng quan trọng hơn việc tối ưu tối đa từng dòng code.

### Question: Khi nào em sẽ tách service?
### Suggested Answer
- Khi một domain bắt đầu có load, lifecycle, hoặc team ownership riêng rõ rệt.
- Ví dụ: booking flow hoặc voucher logic nếu trở nên phức tạp hơn nhiều so với phần còn lại.

## Database

### Question: Tại sao dùng PostgreSQL?
### Suggested Answer
- Vì booking là bài toán cần ACID và invariant mạnh.
- PostgreSQL cho row lock, transaction, unique constraint, rất phù hợp để chống oversell và duplicate booking.
- Đây là chọn correctness-first, không phải chọn database theo trend.

### Question: Làm sao tránh oversell?
### Suggested Answer
- Lock inventory row trong transaction bằng pessimistic locking.
- Re-check available quantity ngay trong transaction trước khi trừ.
- Commit booking và inventory update cùng lúc, nên không có window cho race condition.

### Question: Tại sao không dùng optimistic locking?
### Suggested Answer
- Optimistic locking sẽ làm retry tăng mạnh khi hot concert có nhiều concurrent request.
- Với flash sale, conflict rate rất cao nên optimistic dễ tạo nhiều vòng retry và khó kiểm soát latency.
- Pessimistic lock chậm hơn nhưng đơn giản và chắc chắn hơn cho scope này.

### Question: Nếu Redis down thì sao?
### Suggested Answer
- Hệ thống vẫn chạy được vì PostgreSQL là truth layer.
- Idempotency sẽ chuyển sang dựa vào unique constraint ở DB, chậm hơn nhưng an toàn.
- Queue/timeout jobs có thể bị ảnh hưởng, nhưng booking core vẫn giữ correctness.

## Transaction

### Question: Vì sao enqueue job sau commit?
### Suggested Answer
- Nếu enqueue trước commit thì có thể sinh job cho booking chưa tồn tại nếu transaction rollback.
- Sau commit mới enqueue là cách giữ queue và DB đồng bộ theo trạng thái thật.
- Đây là cách tránh orphan job và expired cleanup sai.

### Question: Làm sao xử lý payment timeout race với expiration job?
### Suggested Answer
- Worker không tin job payload cũ, mà đọc lại booking hiện tại từ DB.
- Nếu booking đã PAID thì worker dừng ngay.
- Nhờ đó payment đến sát deadline vẫn không bị expire nhầm.

### Question: Nếu duplicate request hits hai server cùng lúc?
### Suggested Answer
- Redis cache một mình không đủ vì race cross-server vẫn có thể xảy ra.
- DB unique constraint trên idempotency key là lớp bảo vệ cuối cùng.
- Redis chỉ là fast path, PostgreSQL mới là nguồn quyết định.

## Scaling

### Question: Làm sao scale lên 50k users?
### Suggested Answer
- Tăng connection pooling, tối ưu query, và giữ transaction ngắn.
- Tách read-heavy endpoints sang cache hoặc read replica nếu cần.
- Với hot concert, cần nghĩ tới sharding theo concert/category hoặc giảm contention bằng chiến lược reservation khác.

### Question: Bottleneck đầu tiên là gì?
### Suggested Answer
- Database write contention, đặc biệt là inventory hot row và connection pool.
- Không phải controller hay HTTP layer.
- Vì booking correctness nằm ở DB nên DB sẽ là nơi chạm trần trước.

### Question: Nếu traffic spike mạnh thì xử lý thế nào?
### Suggested Answer
- Giữ phần quyết định booking trong transaction ngắn nhất có thể.
- Đẩy cleanup, notification, retry sang queue.
- Tăng worker count cho delayed jobs và monitor queue depth để tránh backlog.

## Queue

### Question: Tại sao cần queue?
### Suggested Answer
- Để không block request path bằng công việc có thể làm sau.
- Booking response cần nhanh, còn cleanup timeout có thể eventual.
- Queue giúp hấp thụ spike và cho phép retry idempotent jobs.

### Question: Queue fail thì sao?
### Suggested Answer
- Core booking vẫn chạy vì booking decision không phụ thuộc queue.
- Chỉ phần expiration cleanup bị chậm hoặc tồn backlog.
- Worker phải idempotent để job retry an toàn sau khi queue hồi phục.

## Redis

### Question: Redis dùng để làm gì trong hệ thống này?
### Suggested Answer
- Dùng cho idempotency cache và coordination ngắn hạn.
- Không dùng Redis làm source of truth cho inventory hay booking state.
- Mục tiêu là giảm latency và giảm duplicate request, không thay thế DB.

### Question: Tại sao không chỉ dùng Redis cho inventory?
### Suggested Answer
- Redis nhanh nhưng không đủ để làm durable truth cho booking.
- Booking là domain cần correctness và audit trail, nên trạng thái cuối phải nằm ở PostgreSQL.
- Redis-only reservation dễ mất đồng bộ khi restart hoặc failure.

## API design

### Question: Vì sao booking create trả PENDING_PAYMENT thay vì PAID ngay?
### Suggested Answer
- Vì booking được giữ chỗ trước, còn payment là bước sau.
- Mô hình này mô phỏng đúng flow thực tế và cho phép timeout cleanup.
- Nó giúp tách rõ reservation với payment confirmation.

### Question: Tại sao dùng idempotency key?
### Suggested Answer
- Vì user có thể retry do timeout mạng hoặc double click.
- Không có idempotency thì retry có thể tạo nhiều booking hoặc double reserve.
- Key giúp request lặp trả về cùng một kết quả thay vì tạo side effect mới.

## Error handling

### Question: Khi sold out thì trả gì?
### Suggested Answer
- Trả 409 Conflict là hợp lý vì request hợp lệ về mặt cú pháp nhưng không còn tài nguyên để cấp.
- Không nên trả 500 vì đây không phải lỗi hệ thống.
- Response cần rõ để client biết có thể retry hay không.

### Question: Nếu booking pay timeout?
### Suggested Answer
- Booking vẫn ở PENDING_PAYMENT cho tới khi worker expire nó.
- Nếu payment đến trễ sau deadline thì hệ thống phải từ chối hoặc xử lý theo rule rõ ràng.
- Quan trọng là state machine phải chặt, không để booking vừa paid vừa expired.

## Testing

### Question: Em test concurrency thế nào?
### Suggested Answer
- Dùng integration/load test mô phỏng nhiều request cùng concert/category và cùng lúc.
- Assert không oversell, số booking tạo ra khớp inventory, và duplicate request trả về cùng kết quả.
- Tập trung vào invariant hơn là chỉ coverage.

### Question: Test nào quan trọng nhất?
### Suggested Answer
- Test race condition ở booking create và payment-expiration conflict.
- Vì đây là nơi bug nghiệp vụ đắt nhất.
- Unit test vẫn cần, nhưng integration/concurrency test mới chứng minh được correctness.

## Security

### Question: Làm gì để hạn chế abuse?
### Suggested Answer
- Idempotency key để chống retry spam vô tình.
- Role-based access control cho operator APIs.
- Rate limiting và audit log là các improvement nên có nếu vào production.

### Question: Nếu muốn bảo vệ voucher tốt hơn?
### Suggested Answer
- Thêm rate limit theo user/IP, theo voucher code.
- Theo dõi bất thường số lần fail/success.
- Có thể thêm anti-abuse rule ở tầng application, nhưng truth vẫn phải nằm ở DB.

## Product thinking

### Question: Nếu có thêm thời gian em cải thiện gì trước?
### Suggested Answer
- Em sẽ làm observability và integration test trước.
- Vì khi đã có booking flow đúng, bước tiếp theo là nhìn thấy hệ thống đang vận hành thế nào và chứng minh nó chịu tải được.
- Sau đó mới nghĩ tới optimization lớn hơn như sharding hay extraction service.

### Question: Em học được gì từ assignment này?
### Suggested Answer
- Bài học lớn nhất là booking system không phải bài toán CRUD mà là bài toán invariant dưới concurrency.
- Thiết kế tốt là thiết kế chấp nhận trade-off rõ ràng: correctness trước, scale sau.
- Queue, Redis, và cache chỉ có giá trị khi chúng phục vụ truth layer là database.

# 8. Self Reflection

- Điều làm tốt: chọn đúng trọng tâm cho assignment là booking correctness, concurrency control, idempotency, và state machine rõ ràng.
- Limitation: hệ thống vẫn là startup-scale, chưa có HA thật, multi-region, payment gateway thật, hoặc observability đầy đủ.
- Nếu có thêm thời gian: thêm integration/load test concurrency, structured logging, metrics, retry dashboard, rate limiting, và recovery job cho expired booking.
- Lessons learned: đừng để async infrastructure quyết định core business state; quyết định quan trọng phải nằm trong transaction và database constraints.
- Cách trình bày tốt khi phỏng vấn: nhấn mạnh “why” hơn “what”, nói thẳng trade-off, và luôn quay lại câu hỏi “cái gì là source of truth?”.
