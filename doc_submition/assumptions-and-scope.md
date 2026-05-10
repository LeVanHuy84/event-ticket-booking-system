# Assumptions and Scope

# Project Scope

## Scope Definition

This project focuses on designing and implementing a backend system for a Concert Ticket Booking Platform.

The implementation prioritizes:

- Core booking workflows
- Inventory consistency
- Concurrency handling
- Operational management APIs
- Clear architecture and maintainability

The project is intentionally scoped to demonstrate backend engineering decisions and transactional correctness within the assignment timeframe.

---

# API Scope

## Customer API Scope

Customers can:

- Browse published concerts
- View ticket categories, prices, and availability
- Create booking requests
- Apply promotional vouchers
- View booking details and booking status
- Cancel unpaid bookings
- Complete simulated payment for pending bookings

Supported customer APIs:

- `GET /concerts`
- `GET /concerts/:id`
- `POST /bookings`
- `GET /bookings/:bookingCode`
- `POST /bookings/:bookingCode/cancel`
- `POST /bookings/:bookingCode/pay`

---

## Operation API Scope

Operators and administrators can:

- Authenticate using lightweight JWT auth
- Create and publish concerts
- Create ticket categories and inventory
- Review bookings and statuses
- Create voucher campaigns
- Review failed or suspicious bookings
- Manually update booking statuses

Supported operation APIs:

- `POST /auth/login`
- `POST /operations/concerts`
- `POST /operations/concerts/:id/categories`
- `POST /operations/concerts/:id/publish`
- `GET /operations/bookings`
- `GET /operations/bookings/:bookingCode`
- `PATCH /operations/bookings/:bookingCode/status`
- `POST /operations/vouchers`
- `GET /operations/vouchers`

---

# Supported Features

## 1. Customer Booking Workflows

### Browse Concerts

Customers can:

- View published concerts
- View ticket categories
- View ticket prices
- View ticket availability

### Create Booking

Customers can:

- Select ticket categories
- Reserve ticket quantities
- Apply vouchers
- Retry safely using idempotency keys

### Booking Lifecycle

Supported booking statuses:

- `RECEIVED`
- `PENDING_PAYMENT`
- `PAID`
- `CANCELLED`

Expired unpaid bookings automatically transition to `CANCELLED`.

Customers can:

- Track booking status
- Cancel unpaid bookings
- Complete simulated payment

---

## 2. Operation Workflows

Operators and administrators can:

- Create concerts
- Publish inventory
- Create vouchers
- Review bookings
- Handle suspicious bookings
- Update booking statuses manually

### Intentionally Excluded Management Features

- Updating concerts after publication
- Deleting concerts
- Updating voucher configurations
- Deleting vouchers
- Advanced reporting
- Refund processing

---

## 3. Voucher Handling

Supported voucher capabilities:

- Voucher validation
- Voucher usage quotas
- Per-user usage limits
- Voucher usage tracking

Supported voucher type:

- Fixed amount discount

---

## 4. Payment Session Handling

The project does not integrate with real payment providers.

Instead, a lightweight payment session flow simulates:

- Pending payment state
- Payment completion
- Reservation timeout
- Booking expiration

No external payment gateway integration is included.

---

## 5. Flash Sale Protection

The system includes strategies for:

- Preventing overselling
- Handling concurrent booking requests
- Preventing duplicate bookings
- Preventing voucher abuse
- Retry-safe booking creation
- Background expiration processing

Concurrency handling may include:

- PostgreSQL row locking
- Transactions
- Redis coordination
- BullMQ delayed jobs

---

# Out of Scope

The following features are intentionally excluded.

## Real Payment Gateway Integration

No Stripe, PayPal, VNPay, or external gateway integration.

## Seat-Level Reservation

Ticket inventory is category-based only.

No seat map or seat-level selection is supported.

## Refund Workflow

Refund processing is not implemented.

## Notification System

Email, SMS, and push notifications are excluded.

## Third-Party Authentication

No Google Login, Facebook Login, OAuth, or SSO integration.

## Multi-Region Deployment

The system is designed for single-region deployment only.

## Advanced Fraud Detection

Only lightweight suspicious booking handling is considered.

## Real-Time Analytics Dashboard

Advanced analytics and reporting dashboards are excluded.

---

# Technical Scope

## Architecture Style

The project uses a modular monolith architecture.

Modules include:

- Auth Module
- Concert Module
- Booking Module
- Voucher Module

Payment handling remains inside the Booking Module for simplicity.

---

## Infrastructure Components

The project may include:

- PostgreSQL
- Redis
- BullMQ

PostgreSQL is treated as the durable source of truth.

Redis is used for coordination and optimization.

BullMQ is used for asynchronous processing.

---

# API Conventions

## Authentication

- Public concert APIs do not require authentication
- Operator APIs require JWT bearer auth
- Customer booking ownership may optionally use lightweight auth

Advanced identity management is intentionally excluded.

---

## Idempotency

Booking creation supports optional idempotency keys.

Repeated requests using the same key should return the same booking result instead of creating duplicate bookings.

---

## Pagination

List endpoints support:

- `page`
- `limit`

Paginated responses include:

- `page`
- `limit`
- `totalItems`
- `totalPages`

---

# Prioritization Strategy

The implementation prioritizes:

1. Booking correctness
2. Inventory consistency
3. Concurrency handling
4. Data consistency
5. Maintainable architecture
6. Clear module boundaries

Feature completeness is considered secondary to engineering quality and system reasoning.

---

# Engineering Deliverables

The project includes:

- Swagger API documentation
- Postman collection
- Local setup instructions
- Coding guidelines
- API extension guidelines
- Unit testing support

---

# Assumptions and Trade-offs

# Assumptions

## 1. Concert Inventory Is Quantity-Based

The system manages inventory by ticket quantity instead of seat selection.

Reason:

- Simpler booking logic
- Easier concurrency handling
- Better fit for flash-sale traffic

---

## 2. Booking Requires Payment Window

Bookings reserve inventory temporarily before payment completion.

Assumptions:

- Reservations expire automatically
- Default reservation timeout is 15 minutes
- Expired bookings transition to `CANCELLED`

Reason:

- Prevents inventory from being locked indefinitely
- Simulates realistic payment waiting flows

---

## 3. Voucher Usage Is Limited

Each voucher includes:

- Usage quota
- Expiration window
- Per-user limits

Reason:

- Prevents abuse
- Reflects realistic promotion behavior

---

## 4. Flash Sale Traffic Exists

The system assumes concentrated booking spikes during popular concert launches.

Reason:

- Aligns with business requirements
- Influences concurrency design decisions

---

## 5. Operators Can Manually Update Bookings

Operators may manually update booking statuses when operational intervention is needed.

Reason:

- Simplifies operational recovery
- Supports suspicious or failed booking handling

---

# Engineering Trade-offs

## 1. Modular Monolith Instead of Microservices

### Decision

Use a modular monolith architecture.

### Advantages

- Faster development
- Simpler deployment
- Easier debugging
- Lower infrastructure complexity

### Trade-offs

- Lower independent scalability
- Shared database coupling
- Harder service isolation

### Reasoning

The assignment prioritizes simplicity, maintainability, and booking correctness over distributed-system complexity.

---

## 2. PostgreSQL Instead of NoSQL

### Decision

Use PostgreSQL as the primary database.

### Advantages

- Strong transactional guarantees
- Reliable consistency
- Mature relational modeling

### Trade-offs

- More difficult horizontal scaling
- Potential write contention during flash sales

### Reasoning

Booking correctness and transactional consistency are more important than eventual consistency.

---

## 3. Redis for Concurrency Optimization

### Decision

Use Redis for idempotency and coordination.

### Advantages

- Fast in-memory operations
- Helps reduce duplicate requests
- Reduces PostgreSQL pressure

### Trade-offs

- Additional infrastructure
- Requires synchronization strategy

### Reasoning

Redis provides a practical optimization layer for flash-sale traffic handling.

---

## 4. Queue-Based Background Processing

### Decision

Use BullMQ for asynchronous jobs.

Potential jobs:

- Expired booking cleanup
- Reservation timeout handling
- Retryable background workflows

### Advantages

- Reduces synchronous request pressure
- Improves system stability
- Supports retries safely

### Trade-offs

- Additional worker infrastructure
- Eventual consistency for async flows

### Reasoning

Background processing keeps customer-facing APIs fast and stable.

---

## 5. Simplified Payment Flow

### Decision

Do not integrate real payment gateways.

### Advantages

- Smaller implementation scope
- Easier local testing
- Focus remains on booking architecture

### Trade-offs

- No real payment reconciliation
- Limited payment edge-case coverage

### Reasoning

The assignment focuses on backend design rather than external payment integration.

---

## 6. Category-Level Reservation

### Decision

Reserve inventory at category level only.

### Advantages

- Simpler inventory model
- Easier concurrency handling
- Faster implementation

### Trade-offs

- No seat map support
- Lower booking granularity

### Reasoning

The assignment prioritizes concurrency handling over seating complexity.

---

# Known Limitations

The current implementation does not fully address:

- Distributed transactions
- Multi-region consistency
- Real-time analytics pipelines
- Advanced fraud detection
- Event sourcing
- Real payment reconciliation

These concerns are intentionally excluded to keep the project focused and achievable within the assignment scope.
