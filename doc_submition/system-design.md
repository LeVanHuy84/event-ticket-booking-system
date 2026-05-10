# Concert Ticket Booking Platform — System Design

---

# 1. Introduction

## 1.1 Overview

This project is a backend system for an online Concert Ticket Booking Platform designed to support both customer-facing booking flows and internal operation workflows.

The platform allows users to:

- Browse concerts
- View ticket categories and prices
- Reserve tickets
- Apply promotional vouchers
- Track booking status

Besides customer-facing features, the system also provides internal Operation Dashboard APIs for operators and administrators to:

- Monitor bookings
- Manage and publish concert ticket inventory
- Validate ticket availability
- Manage voucher campaigns
- Handle failed or suspicious bookings
- Update booking status manually when necessary

---

## 1.2 Business Goal

The startup plans to launch a Flash Sale Campaign for a highly anticipated concert event during launch week.

The system is expected to handle:

- Around 50,000 users
- Peak traffic of approximately 300–500 booking requests per minute
- Multiple ticket categories per concert
- Limited ticket quantities
- Limited promotional vouchers

The primary business objective is to provide a stable and reliable booking experience while preventing issues commonly caused by flash-sale traffic.

---

# 2. Core Engineering Challenges

The system is primarily designed around several important engineering concerns.

## 2.1 Preventing Ticket Overselling

Concert tickets are limited resources. The system must ensure that ticket quantities are not oversold even when multiple users attempt to reserve tickets concurrently.

## 2.2 Preventing Duplicate Bookings

Users may retry requests because of network instability or slow responses during high traffic periods. The system should prevent duplicate bookings caused by repeated requests.

## 2.3 Preventing Voucher Abuse

Promotional vouchers are limited and should not be abused through repeated claims or concurrent requests.

## 2.4 Handling Flash Sale Traffic

The system should remain stable during sudden spikes in booking requests and avoid service degradation.

---

# 3. Architecture Overview

## 3.1 Architectural Style

This system uses a modular monolith architecture built with:

- NestJS
- PostgreSQL
- Redis
- BullMQ

The design is optimized for a startup-stage concert booking platform that must handle flash-sale traffic, protect ticket inventory correctness, and remain maintainable for a small engineering team.

---

## 3.2 Why Modular Monolith

A modular monolith was chosen because it provides:

- One deployment unit
- Simple local development
- Strong transactional consistency
- Lower infrastructure complexity
- Easier debugging and operations
- Clear module boundaries

The project prioritizes booking correctness and maintainability rather than distributed-system scalability.

---

## 3.3 High-Level Architecture

```mermaid
flowchart LR
    Customer[Customer Client] --> API[API Layer]
    Operator[Operator Console] --> API

    API --> ConcertModule[Concert Module]
    API --> BookingModule[Booking Module]
    API --> VoucherModule[Voucher Module]
    API --> PaymentModule[Payment Simulation Module]

    BookingModule --> PostgreSQL[(PostgreSQL)]
    ConcertModule --> PostgreSQL
    VoucherModule --> PostgreSQL
    PaymentModule --> PostgreSQL

    BookingModule --> Redis[(Redis)]
    VoucherModule --> Redis
    BookingModule --> BullMQ[BullMQ Queue]

    BullMQ --> Worker[Worker Process]
    Worker --> PostgreSQL
    Worker --> Redis
```

---

# 4. Core System Components

## 4.1 API Layer

The API layer exposes HTTP endpoints and performs:

- request validation
- authentication
- authorization
- response mapping

The API layer remains thin and does not contain core business logic.

---

## 4.2 Application Modules

Business logic is separated into feature modules:

- Concert Module
- Booking Module
- Voucher Module
- Payment Module

Each module owns:

- services
- domain rules
- transactional behavior
- database access

---

## 4.3 PostgreSQL

PostgreSQL is the primary source of truth for:

- bookings
- ticket inventory
- voucher usage
- payment sessions
- audit history

Strong transactional consistency is enforced at the database layer.

---

## 4.4 Redis

Redis is used for:

- idempotency keys
- request deduplication
- short-lived coordination
- ephemeral caching

Redis improves responsiveness during flash-sale traffic but is not treated as the durable source of truth.

---

## 4.5 BullMQ

BullMQ handles asynchronous background processing such as:

- reservation timeout cleanup
- delayed booking expiration
- retryable background jobs

This keeps time-based workflows outside the synchronous request path.

---

# 5. Runtime Workflows

## 5.1 Customer Booking Flow

The booking workflow protects ticket inventory, validates voucher usage, and creates a pending-payment booking.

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

---

## 5.2 Booking Expiration Flow

Bookings that are not paid before the reservation timeout are cancelled asynchronously.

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

---

# 6. Concurrency and Consistency Design

## 6.1 Concurrency Strategy

The system uses a combination of:

- PostgreSQL pessimistic locking
- Redis idempotency keys
- BullMQ delayed jobs
- database uniqueness constraints

## 6.2 Overselling Prevention

Overselling is prevented using PostgreSQL row-level locking.

Behavior:

- lock inventory row
- validate available quantity
- reserve inventory transactionally
- commit booking and inventory update atomically

## 6.3 Duplicate Booking Prevention

Duplicate booking protection uses two layers:

- Redis request-level idempotency
- PostgreSQL durable uniqueness constraints

## 6.4 Voucher Protection

Voucher usage is enforced transactionally.

Rules:

- quota limits are checked
- per-user limits are checked
- usage reservation occurs inside the booking transaction
- cancellation releases reserved voucher usage

---

# 7. Booking State Management

## 7.1 Booking Lifecycle

The booking lifecycle is intentionally simplified:

- RECEIVED
- PENDING_PAYMENT
- PAID
- CANCELLED

## 7.2 State Diagram

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: create booking
    RECEIVED --> PENDING_PAYMENT: inventory reserved
    RECEIVED --> CANCELLED: validation failure or operator cancel
    PENDING_PAYMENT --> PAID: payment completed
    PENDING_PAYMENT --> CANCELLED: reservation timeout or operator cancel
    PAID --> [*]
    CANCELLED --> [*]
```

---

# 8. Database Design

## 8.1 Core Tables

### concerts

Stores concert catalog data.

### ticket_categories

Stores sellable ticket categories.

### ticket_inventory

Stores inventory quantities.

### bookings

Stores booking lifecycle state.

### booking_items

Stores ticket items inside a booking.

### vouchers

Stores voucher campaign rules.

### voucher_usages

Stores transactional voucher usage state.

### payment_sessions

Stores simulated payment session state.

---

## 8.2 ERD

```mermaid
erDiagram
    concerts ||--o{ ticket_categories : has
    ticket_categories ||--|| ticket_inventory : inventory
    concerts ||--o{ bookings : receives

    bookings ||--o{ booking_items : contains
    ticket_categories ||--o{ booking_items : references

    vouchers ||--o{ voucher_usages : used_by
    bookings ||--o| voucher_usages : applies

    bookings ||--o| payment_sessions : payment_for
```

---

# 9. Architectural Decisions

## ADR-001: Use Modular Monolith

The system uses a modular monolith because:

- deployment is simpler
- transactional consistency is easier
- infrastructure overhead is lower

## ADR-002: PostgreSQL as Source of Truth

PostgreSQL stores all durable business state because strong consistency is required for:

- booking creation
- inventory reservation
- voucher usage

## ADR-003: Redis for Ephemeral Coordination

Redis is used for:

- idempotency
- request deduplication
- short-lived coordination

## ADR-004: BullMQ for Delayed Processing

BullMQ is used for:

- reservation timeout handling
- delayed cleanup
- retryable background jobs

---

# 10. Scope and Limitations

Out of scope:

- real payment gateway integration
- distributed locking
- CQRS or event sourcing
- multi-region deployment
- seat-level reservation
- advanced fraud detection
- refund workflows

---

# 11. Conclusion

This system design focuses on building a practical and maintainable concert booking backend capable of handling flash-sale booking pressure while preserving booking correctness.

The design prioritizes:

- transactional consistency
- inventory protection
- idempotent booking operations
- operational simplicity
- maintainable modular architecture
