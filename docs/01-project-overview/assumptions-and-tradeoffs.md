# docs/01-project-overview/assumptions-and-tradeoffs.md

# Assumptions and Trade-offs

# Assumptions

## Business Assumptions

### 1. Concert Inventory Is Quantity-Based

The system assumes that ticket booking is managed by ticket quantity instead of individual seat selection.

Reason:

- Simplifies booking logic
- Reduces complexity during flash-sale traffic
- Allows focus on concurrency handling and booking correctness

---

### 2. Booking Requires Payment Window

Bookings are temporarily reserved before payment completion.

Assumption:

- Bookings expire automatically after a limited period if payment is not completed
- Default reservation timeout: 15 minutes

Public booking state transitions treat expiry as a cancellation outcome, so the customer-facing status model stays compact.

Reason:

- Prevents inventory from being locked indefinitely
- Simulates realistic booking workflows

---

### 3. Voucher Usage Is Limited

Each voucher has:

- Usage quota
- Expiration time
- Per-user usage limitation

Reason:

- Prevents voucher abuse
- Reflects realistic promotional campaigns

---

### 4. Traffic Is Concentrated During Flash Sale

The system assumes sudden spikes in booking traffic during popular concert launches.

Reason:

- Aligns with business requirements
- Influences architecture and concurrency strategies

---

### 5. Operators Can Manually Update Booking Status

Internal operators are allowed to manually update booking statuses for operational handling.

Reason:

- Simplifies operational recovery
- Supports failed or suspicious booking cases

---

# Engineering Trade-offs

## 1. Modular Monolith Instead of Microservices

Decision:

The system is implemented as a modular monolith.

Advantages:

- Faster development
- Simpler deployment
- Easier local setup
- Lower operational complexity
- Suitable for assignment scope and startup stage

Trade-offs:

- Lower independent scalability between modules
- Shared database coupling
- Harder service isolation compared to microservices

Reasoning:

At the current business scale and assignment scope, development speed and maintainability are prioritized over distributed system complexity.

---

## 2. PostgreSQL Instead of NoSQL Database

Decision:

PostgreSQL is used as the primary database.

Advantages:

- Strong transactional support
- Reliable consistency guarantees
- Suitable for booking and payment-related operations
- Mature relational modeling

Trade-offs:

- Horizontal scaling is more complex compared to some NoSQL solutions
- Higher contention risk during peak traffic

Reasoning:

Consistency and transaction reliability are more important than eventual consistency for ticket booking operations.

---

## 3. Redis for Concurrency Handling

Decision:

Redis may be used for inventory reservation and concurrency optimization during flash-sale scenarios.

Advantages:

- Fast in-memory operations
- Atomic commands help reduce overselling risks
- Reduces database load during flash sales

Trade-offs:

- Additional infrastructure complexity
- Requires synchronization strategy with database state

Reasoning:

Redis provides a practical balance between performance and implementation complexity for flash-sale scenarios.

---

## 4. Queue-Based Background Processing

Decision:

Asynchronous jobs are processed using BullMQ.

The queue system is intended mainly for non-critical asynchronous workflows.
Critical booking consistency still relies on transactional validation.

Potential jobs:

- Expired booking cleanup
- Payment simulation
- Booking timeout handling

Advantages:

- Reduces synchronous request load
- Improves system stability during traffic spikes
- Supports retry mechanisms

Trade-offs:

- Increased operational complexity
- Eventual consistency in some workflows

Reasoning:

Background processing improves responsiveness and protects the system during high concurrency periods.

---

## 5. Simplified Payment Flow

Decision:

Real payment gateway integration is not implemented.

Advantages:

- Reduces implementation scope
- Allows focus on booking architecture
- Simplifies local testing

Trade-offs:

- Does not fully represent production payment workflows
- No real payment reconciliation

Reasoning:

The assignment prioritizes backend architecture thinking rather than third-party payment integration.

---

## 6. Category-Level Ticket Reservation

Decision:

The system reserves ticket quantities per category instead of individual seats.

Advantages:

- Simpler inventory management
- Easier concurrency handling
- Faster implementation

Trade-offs:

- No seat map support
- Lower booking granularity

Reasoning:

The assignment focuses more on system design and concurrency handling than seat allocation complexity.

---

# Known Limitations

The current implementation may not fully address:

- Distributed transactions
- Multi-region deployment consistency
- Real-time analytics pipelines
- Advanced fraud detection
- Large-scale event sourcing
- Real payment reconciliation

These concerns are acknowledged but intentionally excluded to keep the project focused and achievable within the assignment scope.
