# Indexing and Consistency

## Indexing Goals

Keep indexes limited to the paths used in booking, validation, and operator flows.

That keeps write performance simple and avoids turning the assignment into an indexing exercise.

## Booking and Inventory Indexes

```sql
CREATE UNIQUE INDEX idx_bookings_booking_code ON bookings (booking_code);
CREATE UNIQUE INDEX idx_bookings_idempotency_key ON bookings (idempotency_key)
WHERE idempotency_key IS NOT NULL;
CREATE INDEX idx_bookings_user_created_at ON bookings (user_id, created_at DESC);
CREATE INDEX idx_bookings_status_created_at ON bookings (status, created_at DESC);
CREATE UNIQUE INDEX idx_ticket_inventory_category_id ON ticket_inventory (ticket_category_id);
```

These cover booking lookup, duplicate request protection, booking history, and hot inventory access.

Practical mapping:

- booking status pages use `bookings.booking_code`
- retry-safe create booking uses `bookings.idempotency_key`
- customer booking lists use `bookings.user_id, created_at`
- expiration scans use `bookings.status, created_at`
- reservation locking uses `ticket_inventory.ticket_category_id`

The inventory index is the one that matters most during flash-sale traffic because every booking request touches the same small set of hot rows.

## Voucher and Audit Indexes

```sql
CREATE UNIQUE INDEX idx_vouchers_code ON vouchers (code);
CREATE INDEX idx_vouchers_active_window ON vouchers (is_active, starts_at, ends_at);
CREATE UNIQUE INDEX idx_voucher_usages_voucher_user ON voucher_usages (voucher_id, user_id)
WHERE status = 'ACTIVE';
CREATE INDEX idx_booking_status_history_booking_created_at
ON booking_status_history (booking_id, created_at DESC);
CREATE UNIQUE INDEX idx_payment_sessions_booking_id ON payment_sessions (booking_id);
CREATE INDEX idx_operator_action_logs_target_created_at
ON operator_action_logs (target_type, target_id, created_at DESC);
```

That set is enough for the current scope. Avoid extra indexes unless a real query needs them.

The voucher usage index should only protect active claims. Released rows stay in the table for audit history and do not count as active consumption.

The audit and operator indexes exist for review screens, not for heavy analytical workloads.

If the review screens are slow later, the first fix should still be a targeted index, not a broader schema redesign.

## Source of Truth

- PostgreSQL stores the durable business state.
- Redis is only for ephemeral coordination and request deduplication.
- BullMQ is only for delayed cleanup and retryable background work.

If PostgreSQL does not confirm the state, the system should not treat it as final.

This keeps the design simple:

- PostgreSQL decides the booking truth
- Redis only speeds up duplicate detection and short-lived coordination
- BullMQ only schedules delayed cleanup work

This division is enough for a small modular monolith. There is no need to add queue-based domain events or distributed consistency wording.

## Retry-Safe Behavior

- duplicate booking requests return the same booking through the idempotency key
- timeout jobs check PostgreSQL before changing state
- inventory restoration happens once because it is guarded by the booking status
- released voucher usage remains as audit history, not active consumption

Retry-safe handling is implemented by checking the current PostgreSQL state before each state change. The worker or request handler should be able to run twice without doubling the effect.

Examples:

- a second booking request with the same idempotency key returns the existing booking
- a repeated timeout job sees the booking already cancelled and exits
- a repeated voucher release sees the usage already released and does nothing

## Practical Notes

- PostgreSQL row-level locking protects the hot inventory row
- Redis improves speed but never owns correctness
- BullMQ jobs are work items, not business truth

Do not add extra indexes for theoretical scale. The current workload is flash-sale booking traffic, not a reporting or multi-region workload.

If the schema changes later, update indexes only when there is a matching query path in the application.

## Minimal Consistency Rules

- booking state changes happen in PostgreSQL first
- Redis keys may expire without affecting correctness
- BullMQ jobs must verify the booking state before doing work
- inventory restoration must check that the booking is still unpaid
- voucher release must check that the usage is still active

## What Not to Add

- distributed consistency theory
- CQRS language
- event sourcing patterns
- multi-region replication assumptions
- broad future-scale index speculation

## Review Checklist

- does the query need a new index
- does PostgreSQL already enforce the rule
- does Redis only speed up the request
- does BullMQ only delay cleanup work
