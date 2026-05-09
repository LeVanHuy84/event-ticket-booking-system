# Concurrency and Consistency

## Engineering Focus

This is the most important engineering concern in the system. The platform must prevent overselling, reject duplicate bookings, control voucher abuse, and remain correct when users retry requests during flash-sale traffic.

The goal is not to build a theoretically perfect distributed system. The goal is to choose practical mechanisms that are strong enough for a startup-stage modular monolith using PostgreSQL, Redis, and BullMQ.

## Problem Areas

- Overselling ticket inventory when many customers book at once
- Duplicate bookings caused by retries or slow responses
- Retry storms during peak traffic
- Duplicate voucher claims under concurrency
- Reservation timeout races with payment completion

## Approach Comparison

### Database Pessimistic Locking

Best fit for the core booking transaction. Lock the ticket inventory row or reservation record while checking and decrementing availability.

Pros:

- Strong correctness
- Easy to reason about inside one PostgreSQL transaction
- Prevents two concurrent requests from consuming the same remaining quantity

Cons:

- Lower throughput than optimistic approaches under heavy contention
- Can reduce concurrency on the hottest concerts

### Optimistic Locking

Useful for lower-contention updates, but not the best primary defense for flash-sale booking.

Pros:

- Higher concurrency when conflicts are rare
- Simple for some non-critical records

Cons:

- More retries when traffic is concentrated on one concert
- Retry amplification under flash-sale pressure

### Redis Atomic Operations

Useful as a fast coordination layer for idempotency and duplicate prevention, but not as the source of truth for inventory.

Pros:

- Fast
- Good for short-lived request deduplication

Cons:

- Not enough by itself for durable booking correctness
- Redis state alone should not decide final inventory truth

### Distributed Locks

Not the primary design choice.

Pros:

- Can serialize access across processes

Cons:

- Operationally more complex than needed
- Easy to misuse as a substitute for proper transactional design

### Queue-Based Serialization

Useful for delayed cleanup and some non-critical workflows, but not for the main booking request path.

Pros:

- Smooths background work
- Great for reservation timeout cleanup

Cons:

- Adds latency if used for the main booking path
- Does not replace transactional protection

## Practical Choice

The recommended combination is:

- PostgreSQL pessimistic locking for ticket inventory reservation and booking creation
- Redis idempotency keys for request deduplication
- BullMQ for delayed reservation timeout processing
- PostgreSQL uniqueness and state checks for final correctness

This is the most practical setup for a startup-scale system with a flash-sale use case.

## Overselling Prevention

Overselling is prevented by reserving inventory inside a PostgreSQL transaction with row-level locking.

Behavior rules:

- Read the current available quantity under lock
- Reject the booking if quantity is insufficient
- Decrement only after all validation passes
- Commit only when the booking record and inventory update are both valid

This ensures the same remaining ticket inventory cannot be consumed twice by concurrent requests.

## Duplicate Booking Prevention

Duplicate booking prevention has two layers:

1. Request-level idempotency key tracking in Redis and PostgreSQL
2. Durable uniqueness checks in PostgreSQL for booking identity or request identity

If the same booking request arrives again with the same idempotency key, the system should return the original result instead of creating a second booking.

### Idempotency Key Workflow

1. Client sends an idempotency key with the booking request.
2. API layer forwards the key to the Booking Module.
3. Booking Module checks Redis for an existing result.
4. If a completed result exists, return it immediately.
5. If the request is in progress, reject or wait according to the chosen policy.
6. If the request is new, reserve the key and continue in PostgreSQL.
7. After commit, store the final booking result.

### Duplicate Request Behavior

- Same request and same idempotency key: return the same booking result
- Same user and same voucher claim in the same time window: reject or reuse the original outcome according to the business rule
- Same booking content with a different idempotency key: treat it as a new request only if business rules allow it

## Voucher Abuse Prevention

Voucher protection should be enforced by PostgreSQL-backed usage records and constrained by per-user limits.

Rules:

- A voucher campaign has a usage quota
- A user can only claim within the allowed per-user limit
- Voucher usage must be reserved transactionally when the booking is created
- A failed or unpaid booking must release or invalidate the reservation according to the final state model

Redis can help reduce repeated attempts, but PostgreSQL should decide the final voucher usage truth.

## Retry Storm Handling

During flash-sale traffic, clients may retry aggressively because of timeouts or slow responses. The system should stay stable by combining:

- Idempotency keys
- Short request timeouts
- Fast rejection for duplicate in-flight requests
- Small, bounded database transactions
- Background expiration jobs instead of synchronous cleanup

The important property is that retries should not multiply the business effect of one request.

## Reservation Timeout Handling

Reservation timeout handling must be safe to run more than once.

Recommended behavior:

- Schedule one delayed BullMQ job when booking enters pending payment
- On job execution, re-check booking state in PostgreSQL
- If already paid, do nothing
- If still pending payment, expire the booking and restore inventory

This keeps timeout cleanup correct even if jobs are retried or delivered more than once.

## Inventory Consistency Behavior

Inventory consistency should follow one rule: PostgreSQL is the source of truth.

- Redis can cache availability information for short reads
- Redis can mark a request as in-flight
- BullMQ can restore inventory after timeout
- Only PostgreSQL final state determines the actual available quantity

That approach avoids the false confidence of using Redis as a replacement for transactional inventory protection.

## Booking Consistency Guarantees

The system should guarantee:

- A booking is either created exactly once or rejected without side effects
- Ticket inventory cannot be sold twice
- Voucher usage cannot be claimed twice beyond the allowed rules
- Reservation timeout cleanup cannot double-restore inventory
- Operator manual updates remain auditable and controlled

These guarantees are practical and strong enough for the project scope without introducing heavy distributed coordination.
