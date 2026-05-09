# Data Architecture

## Data Storage Strategy

The system uses PostgreSQL for durable business records and Redis for ephemeral coordination. This split keeps the source of truth in one place while allowing the booking flow to survive flash-sale pressure.

### PostgreSQL Usage Strategy

PostgreSQL stores:

- Concerts
- Ticket categories
- Published ticket inventory
- Bookings
- Booking status history
- Voucher campaigns
- Voucher usage records
- Payment simulation state

PostgreSQL is the transactional boundary for the business. If a booking is created, ticket inventory is reserved, and voucher usage is recorded, those changes must commit together or roll back together.

### Transaction Boundaries

Use a single database transaction when the operation must remain consistent as one business decision. Typical transactional units are:

- Booking creation with ticket inventory reservation
- Voucher usage reservation tied to a booking
- Booking cancellation with inventory restoration
- Manual operator status update with audit logging

Keep transactions short. Do not hold them open while waiting for external systems or long-running jobs.

### Redis Usage Strategy

Redis stores ephemeral data that helps the system stay fast and safe under retry pressure:

- Idempotency keys
- Short-lived reservation locks or markers
- Request deduplication state
- Temporary booking timeout markers
- Hot cache for read-heavy availability data when appropriate

Redis is not the durable record of booking truth. Any Redis value that matters for correctness must be backed by PostgreSQL or be reconstructible from PostgreSQL.

### BullMQ Queue Usage

BullMQ manages delayed and retryable work such as reservation timeout cleanup. A delayed job should be created when a booking enters the waiting-for-payment state. If payment is not completed before the reservation timeout, the worker finalizes expiration and returns the ticket inventory.

## Persistence Considerations

The durable model should preserve enough history to explain what happened during flash-sale traffic:

- Current booking state
- State transition history
- Voucher usage evidence
- Inventory reservation and restoration evidence
- Operator overrides

This is not event sourcing. It is straightforward relational persistence with enough auditability to diagnose booking behavior.

## What Is Transactional, Cached, and Asynchronous

### Transactional

- Booking creation
- Ticket inventory reservation
- Voucher usage reservation
- Booking cancellation and restoration
- Manual status updates

### Cached or Ephemeral

- Idempotency keys
- Temporary request locks
- Short-lived availability snapshots when useful
- Reservation timeout markers

### Asynchronous

- Reservation timeout cleanup
- Deferred expiration handling
- Retryable operational cleanup tasks

## Redis Key Naming Examples

Use a predictable naming pattern with clear prefixes:

```text
booking:idempotency:{idempotencyKey}
booking:reservation:{bookingId}
booking:timeout:{bookingId}
voucher:usage:{voucherId}:{userId}
inventory:availability:{concertId}:{categoryId}
```

If a key represents business safety, give it a short TTL and also persist the final state in PostgreSQL.

## Inventory Persistence Flow

1. Operator publishes ticket inventory in PostgreSQL.
2. Customer creates a booking request.
3. Booking Module starts a transaction.
4. Ticket inventory is reserved by updating the durable inventory record.
5. Voucher usage is reserved if the booking includes a voucher.
6. Booking is stored in `PENDING_PAYMENT`.
7. A delayed BullMQ job is scheduled for the reservation timeout.
8. On payment completion or expiration, PostgreSQL is updated and inventory is finalized.

```mermaid
flowchart TD
    Request[Booking Request] --> Tx[PostgreSQL Transaction]
    Tx --> Inventory[Reserve Ticket Inventory]
    Tx --> Voucher[Reserve Voucher Usage]
    Tx --> Booking[Create Booking Record]
    Booking --> Queue[Schedule BullMQ Timeout Job]
    Queue --> Worker[Worker Process]
    Worker --> Finalize[Expire or Confirm Booking]
    Finalize --> Restore[Restore Inventory if Needed]
```

## Booking Expiration Handling

Booking expiration should be driven by the reservation timeout, not by a synchronous request waiting in the API process. The worker checks whether the booking is still unpaid and then moves it to the `CANCELLED` outcome according to the booking lifecycle rules.

Inventory restoration must happen exactly once. That means expiration processing must be idempotent and safe to retry.

## Queue Processing Overview

BullMQ jobs should be designed as:

- Idempotent
- Retry-safe
- Small and focused
- Backed by PostgreSQL state checks before making changes

The worker should never assume the job is the only signal. It should always verify the booking state in PostgreSQL before mutating anything.

## Data Consistency Strategy

The consistency model is simple:

- PostgreSQL decides durable booking truth
- Redis reduces duplicate request pressure and supports fast coordination
- BullMQ performs delayed cleanup

That combination gives strong practical consistency without distributed transaction complexity.
