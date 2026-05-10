# Architecture Decisions

This document records the main architecture decisions in ADR style. The goal is to explain why the system was designed this way, not just what was chosen.

## ADR-001: Use a Modular Monolith

### Context

The platform needs clear booking correctness, maintainable code structure, and simple startup operations. The current scope does not require independent deployment of booking, voucher, and payment capabilities.

### Decision

Use a modular monolith built with NestJS instead of microservices.

### Consequences

- One deployable application is easier to build and operate
- Strong consistency is easier to enforce in PostgreSQL
- Module boundaries still keep the codebase organized

### Trade-Offs

- Less independent scaling than microservices
- Requires discipline to keep module boundaries clean
- Extraction later is possible but not automatic

## ADR-002: Use PostgreSQL as the Source of Truth

### Context

The system needs durable records for bookings, ticket inventory, voucher usage, and operator actions.

### Decision

Use PostgreSQL for all durable business state.

### Consequences

- Transactional booking logic is straightforward
- Inventory reservation and voucher usage can be committed atomically
- Booking history is easier to audit

### Trade-Offs

- PostgreSQL becomes the main write contention point during flash sales
- Schema and transaction design must be careful

## ADR-003: Use Redis for Ephemeral Coordination

### Context

Flash-sale traffic will produce retries, duplicate submissions, and short-lived coordination needs.

### Decision

Use Redis for idempotency keys, request deduplication, and other short-lived coordination data.

### Consequences

- Faster protection against duplicate requests
- Lower pressure on PostgreSQL for transient state

### Trade-Offs

- Redis is not the source of truth
- Correctness must still be backed by PostgreSQL

## ADR-004: Use BullMQ for Delayed Cleanup

### Context

Bookings need reservation timeout handling after payment waiting ends.

### Decision

Use BullMQ for delayed reservation timeout jobs and other retryable background tasks.

### Consequences

- Expiration cleanup runs outside the request path
- Retryable background work is easier to manage

### Trade-Offs

- Adds a worker process and queue infrastructure
- Requires idempotent job handlers

## ADR-005: Use Category-Based Ticket Inventory

### Context

The project scope is focused on flash-sale booking correctness, not seat selection.

### Decision

Model ticket inventory by quantity per category instead of by individual seat.

### Consequences

- Booking logic becomes much simpler
- Concurrency control is easier to reason about
- Inventory reservation can be handled transactionally at the category level

### Trade-Offs

- The system does not support seat maps or seat-level selection
- It is less feature-rich than a full venue seating product

## ADR-006: Model Payment Session Within Booking

### Context

The project requires a realistic booking flow that includes waiting-for-payment behavior, but integrating a real payment gateway is outside the current scope.

### Decision

Instead of implementing a full payment module, the system models a lightweight payment session entity within the booking workflow. This session represents payment states such as pending, completed, or expired, allowing bookings to transition through realistic payment-related states.

### Consequences

- The booking lifecycle can represent pending and completed payment states realistically
- Timeout and payment expiration behavior can be demonstrated
- The architecture remains simple and self-contained
- No external payment provider integration is required

### Trade-Offs

- The system does not perform real payment processing
- Payment-related edge cases are only represented at the workflow and state-management level
- Advanced payment concerns such as transactions, refunds, and gateway callbacks are out of scope

## ADR-007: Use Asynchronous Reservation Timeout Cleanup

### Context

Bookings must be released after the reservation timeout if payment is not completed.

### Decision

Use an asynchronous delayed job to perform booking expiration and inventory restoration.

### Consequences

- The API request path stays fast
- Timeout cleanup can be retried safely
- Inventory restoration does not block customer requests

### Trade-Offs

- Expiration is not immediate to the millisecond
- The worker must verify state before changing anything

## ADR-008: Avoid Microservices in the Current Scope

### Context

The current project is a startup-stage backend design exercise with a strong correctness focus.

### Decision

Do not introduce microservices, event sourcing, CQRS, or multi-region patterns now.

### Consequences

- The architecture stays practical and maintainable
- Engineering effort goes into the important booking problems instead of infrastructure complexity

### Trade-Offs

- The design is less distributed-systems-oriented
- Future extraction will require deliberate refactoring if scale demands it
