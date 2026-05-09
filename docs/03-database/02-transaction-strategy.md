# Transaction Strategy

## Goal

Keep the booking flow atomic. Inventory reservation, voucher reservation, booking creation, and audit writes should commit together or roll back together.

The transaction should stay short. It should decide the database state and then return control to the application.

## Booking Creation Flow

The booking transaction should:

1. Check the idempotency key if one is provided
2. Lock the inventory row for the selected ticket category
3. Re-check available quantity
4. Reserve inventory
5. Validate and reserve the voucher when one is used
6. Create the booking row
7. Create booking items
8. Write booking status history
9. Commit only if every step succeeds

If any step fails, the transaction rolls back completely.

The same transaction should also preserve the booking status path used in the application: initial creation, pending payment, paid, or cancelled.

## Inventory Reservation

Inventory reservation uses PostgreSQL row-level locking on the hot inventory row.

Pattern:

- select the row `FOR UPDATE`
- read the latest quantity inside the transaction
- update the row after validation passes

This keeps flash-sale conflicts inside the database instead of the application layer.

The application should not try to reserve inventory first in Redis and reconcile later. The database row is the authoritative lock target.

The inventory row is unique per ticket category, so the lock target is predictable and easy to reason about.

## Voucher Reservation

Voucher handling stays in the same booking transaction.

The transaction should:

- confirm the voucher is active
- confirm the quota and per-user limit still allow usage
- create or update the voucher usage row

If the booking fails, the voucher state must roll back with it.

Voucher validation should be performed after inventory is locked but before the booking is committed. That keeps the booking result and the voucher claim aligned.

Per-user limits are checked here as business rules, not through separate orchestration logic.

## Cancellation and Expiration

Cancellation and timeout expiration also run in a transaction.

The transaction should:

- lock the booking row
- confirm the current state allows the transition
- restore inventory only for unpaid bookings
- release voucher usage when the booking never reached `PAID`
- write the status history row

Inventory restoration must be idempotent so a retry does not restore twice.

For timeout expiration, the worker should reload the booking from PostgreSQL before changing anything. If the booking is already final, the worker should exit without side effects.

Cancellation and expiration use the same safety rule: only one durable state change should be possible for the same booking state.

That keeps the timeout worker simple: read the booking, verify the state, update once, and stop.

## BullMQ Timing

BullMQ jobs must be enqueued only after the booking transaction commits successfully.

Safe order:

1. Start the transaction
2. Write booking and inventory changes
3. Commit
4. Enqueue the delayed expiration job

Do not enqueue jobs from inside an open transaction.

If the commit fails, the delayed cleanup job must never be created. That avoids orphaned timeout jobs for bookings that do not exist.

The worker can safely retry because it always re-checks PostgreSQL before taking action.

## Operator Updates

Manual operator actions that change booking status should follow the same pattern:

- lock the booking row
- validate the current status
- apply the allowed transition
- write an operator log entry in the same transaction

Operator actions should reuse the same status rules as the normal booking flow. The operator path can bypass the customer UI, but it should not bypass database safety.

Typical examples are manual cancellation, confirming a paid booking, or correcting an invalid operational state.

If an operator action touches inventory or voucher usage, it still belongs in the same transaction as the booking state change.

## Rollback Rules

If validation or update fails, the transaction leaves no partial state behind.

Rollback should leave:

- inventory unchanged
- booking unchanged or not created
- voucher usage unchanged
- audit rows unchanged unless the rejected attempt is logged separately

That is enough for a backend assignment scope. The key requirement is that no partial booking, partial inventory change, or half-applied voucher claim should survive a failed transaction.

In practice, this means the service layer can keep the logic small: lock, validate, update, write audit, commit.

## Implementation Notes

- keep the transaction boundary in the application service, not in the controller
- do not wait for payment completion inside the booking transaction
- keep retry handling outside the database transaction itself
- rely on the database for correctness, not on application-side rechecks after commit
