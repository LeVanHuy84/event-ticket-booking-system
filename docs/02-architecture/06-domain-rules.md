# Domain Rules

## Scope

These rules define the booking domain behavior for the Concert Ticket Booking Platform. They are written for implementation in a startup-stage modular monolith and should be enforced by application services and database constraints where appropriate.

The system uses the terms booking, ticket inventory, operator, and reservation timeout consistently.

## Booking Rules

- A booking must be created for a specific concert and ticket category.
- A booking must reserve a positive ticket quantity.
- A booking cannot reserve more tickets than the available ticket inventory.
- A booking starts in `RECEIVED` and moves to `PENDING_PAYMENT` only after inventory reservation succeeds.
- A booking in `PAID` cannot return to `PENDING_PAYMENT`.
- A booking in `CANCELLED` is terminal and cannot be reopened.
- A booking must keep a durable status history for auditability.

## Ticket Inventory Rules

- Ticket inventory is quantity-based per concert category.
- Ticket inventory is reserved in PostgreSQL as part of the booking transaction.
- The available quantity must never become negative.
- Ticket inventory can be restored only from a non-final unpaid booking outcome.
- Inventory restoration must happen exactly once for a given booking lifecycle event.
- Inventory published by an operator becomes visible for customer booking requests only after it is saved durably.

## Voucher Rules

- A voucher can only be used within its active time window.
- A voucher must have remaining usage quota before it can be applied.
- A voucher must obey its per-user usage limit.
- A voucher can be reserved only when the booking transaction succeeds.
- Voucher usage must be released if the booking fails before reaching a final outcome.
- Voucher usage must not be double-consumed by duplicate requests.
- A voucher tied to a booking should be auditable through durable usage records.

## Booking Expiration Rules

- Every pending payment booking has a reservation timeout.
- The default reservation timeout is 15 minutes unless configured otherwise.
- When the reservation timeout is reached, the booking must be checked against its current durable state before any update.
- If the booking is still unpaid, it must be marked `CANCELLED` and its reserved ticket inventory restored.
- If the booking is already `PAID`, the expiration worker must do nothing.
- Expiration processing must be idempotent and safe to retry.
- Inventory restoration caused by expiration must happen exactly once.

## Operator Rules

- Operators may create and publish ticket inventory through the Concert Module.
- Operators may inspect bookings, ticket inventory, and voucher campaigns through read interfaces exposed by existing modules.
- Operators may manually update booking status only through the Booking Module's controlled application logic.
- Manual status updates must respect the same state transition rules as customer-initiated transitions.
- Operator updates cannot bypass inventory consistency rules.
- Operator updates cannot force a `PAID` booking back to `PENDING_PAYMENT`.
- Manual operations that affect booking state must be recorded by the Booking Module with actor and reason information.
- Operator authorization and audit trails are enforced at the API layer, not in the modules themselves.

## Idempotency and Retry Rules

- Booking creation must accept an idempotency key.
- A repeated request with the same idempotency key must return the same outcome instead of creating a second booking.
- A request that is already in flight should not create duplicate inventory reservations.
- Retry handling must be safe under slow responses and client timeouts.
- Duplicate request handling must be backed by Redis for fast coordination and PostgreSQL for durable truth.
- Retryable operations must be designed so they can be executed more than once without changing the result twice.
- Request deduplication must never weaken booking correctness.
