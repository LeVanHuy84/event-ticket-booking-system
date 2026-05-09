# Runtime Workflows

## Customer Booking Flow

The booking workflow must protect ticket inventory, validate voucher usage, and create a pending payment booking without exposing inconsistent intermediate states.

### Happy Path

```mermaid
sequenceDiagram
    participant C as Customer
    participant API as API Layer
    participant B as Booking Module
    participant V as Voucher Module
    participant I as Concert Module
    participant P as PostgreSQL
    participant R as Redis
    participant Q as BullMQ

    C->>API: Submit booking request
    API->>B: Create booking command
    B->>R: Check idempotency key
    R-->>B: Not processed yet
    B->>P: Start transaction
    B->>I: Verify ticket availability
    I-->>B: Availability confirmed
    B->>V: Validate voucher
    V-->>B: Voucher accepted
    B->>P: Reserve ticket inventory and save booking
    P-->>B: Commit success
    B->>R: Store idempotency key result
    B->>Q: Schedule reservation timeout job
    B-->>API: Return booking with PENDING_PAYMENT
    API-->>C: Booking accepted
```

### Failure Path

```mermaid
sequenceDiagram
    participant C as Customer
    participant API as API Layer
    participant B as Booking Module
    participant V as Voucher Module
    participant I as Concert Module
    participant P as PostgreSQL
    participant R as Redis

    C->>API: Submit booking request
    API->>B: Create booking command
    B->>R: Check idempotency key
    R-->>B: Not processed yet
    B->>P: Start transaction
    B->>I: Verify ticket availability
    I-->>B: No availability
    B-->>API: Reject booking
    API-->>C: Show sold-out response
```

## Voucher Validation Flow

Voucher validation is part of booking correctness, not a loose post-processing step. The booking request should only continue if the voucher is valid, within quota, within time window, and not already consumed by the same user.

```mermaid
sequenceDiagram
    participant B as Booking Module
    participant V as Voucher Module
    participant P as PostgreSQL

    B->>V: Validate voucher request
    V->>P: Read voucher campaign and usage state
    P-->>V: Voucher data
    V-->>B: Voucher valid or rejected
```

## Payment Waiting Flow

After booking creation, the system places the booking into a waiting-for-payment state. The booking remains reserved until the reservation timeout expires or payment completes.

```mermaid
sequenceDiagram
    participant C as Customer
    participant API as API Layer
    participant B as Booking Module
    participant P as PostgreSQL

    C->>API: Complete payment before timeout
    API->>B: Mark payment complete
    B->>P: Update booking to PAID
    P-->>B: Commit success
    B-->>API: Payment accepted
```

## Booking Expiration Flow

The expiration worker must check the durable booking state before taking action. If the booking is already paid, it should do nothing. If it is still pending payment after the reservation timeout, the worker marks it `CANCELLED` and restores ticket inventory.

```mermaid
sequenceDiagram
    participant Q as BullMQ
    participant W as Worker
    participant B as Booking Module
    participant P as PostgreSQL

    Q->>W: Reservation timeout job
    W->>B: Process expiration
    B->>P: Read current booking state
    P-->>B: Booking still pending payment
    B->>P: Mark booking as CANCELLED and restore inventory
    P-->>B: Commit success
    B-->>W: Expiration complete
```

## Failed Booking Flow

Failures can happen due to invalid voucher data, sold-out ticket inventory, duplicate request detection, or transient database issues. The workflow should fail fast and leave durable state unchanged unless the transaction commits.

```mermaid
sequenceDiagram
    participant API as API Layer
    participant B as Booking Module
    participant P as PostgreSQL

    API->>B: Create booking command
    B->>P: Start transaction
    B->>P: Detect validation or inventory failure
    P-->>B: Rollback
    B-->>API: Return failure response
```

## Operator Manual Update Flow

Operators can manually update booking status when operational handling is required. The update must still go through the booking workflow rules and write an audit trail.

```mermaid
sequenceDiagram
    participant O as Operator
    participant API as API Layer
    participant B as Booking Module
    participant P as PostgreSQL

    O->>API: Submit manual status update
    API->>B: Request controlled booking update
    B->>P: Validate current state and write audit log
    P-->>B: Commit success
    B-->>API: Update complete
    API-->>O: Show result
```

## Workflow Notes

- Customer-facing calls should stay fast and deterministic
- Expiration logic should be asynchronous and retry-safe
- Operator workflows should remain controlled and auditable
- No workflow should depend on background jobs as the only source of truth
