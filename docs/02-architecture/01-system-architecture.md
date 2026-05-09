# System Architecture

## Overview

This system uses a modular monolith architecture built with NestJS, PostgreSQL, Redis, and BullMQ. The design is optimized for a startup-stage Concert Ticket Booking Platform that must handle flash-sale traffic, protect ticket inventory correctness, and remain maintainable for a small engineering team.

The system keeps the customer-facing booking workflow, ticket inventory management, voucher handling, payment simulation, and operator workflows in one deployable application. The modules are separated by clear boundaries inside the codebase so the system stays simple to run while still being organized enough to evolve later.

## Why Modular Monolith

The modular monolith is the best fit for the current scope because it gives the system:

- One deployment unit and one operational surface
- Simple local development and debugging
- Strong transactional consistency inside PostgreSQL
- Lower infrastructure overhead than microservices
- Clear module boundaries without distributed-system complexity

This project is not trying to optimize for organizational scaling or multi-team autonomy. It is trying to prove that the booking flow, reservation timeout handling, and voucher protection can be implemented correctly under flash-sale pressure without overengineering.

## System Boundaries

The backend is responsible for:

- Customer APIs for browsing concerts, creating bookings, and checking booking status
- Operator APIs for publishing ticket inventory, reviewing bookings, and manual booking status updates
- Ticket inventory reservation and restoration
- Voucher validation and usage control
- Booking expiration handling after the reservation timeout
- Asynchronous background processing for delayed cleanup and non-critical asynchronous tasks

The backend does not split into separate services for booking, voucher, or payment in the current scope. It does not depend on event sourcing, CQRS, Kafka, or multi-region consistency.

## Core Backend Components

### API Layer

The API layer exposes HTTP endpoints and performs request validation, authentication, authorization, and response mapping. It should stay thin. It should not own business rules that decide ticket inventory reservation, voucher usage, or booking state transitions.

### Application Modules

Business logic lives inside NestJS feature modules. Each module owns its own services, domain rules, and data access patterns. Cross-module interaction happens through exported services or application-level interfaces, not through direct database shortcuts.

### PostgreSQL

PostgreSQL is the source of truth for durable business data such as concerts, ticket inventory, bookings, voucher campaigns, voucher usage records, and payment simulation state. It is the primary consistency boundary for booking correctness.

### Redis

Redis is used for fast ephemeral coordination, request deduplication, reservation timeout support, rate-limited usage checks, and short-lived cache entries. Redis helps absorb flash-sale pressure, but it is not treated as the durable source of truth.

### BullMQ

BullMQ handles asynchronous jobs such as reservation timeout cleanup and other delayed or retryable background tasks. This keeps time-based workflows out of the request path and prevents synchronous booking requests from becoming slow under load.

## Infrastructure Overview

The practical runtime shape is:

- One NestJS API application for customer and operator HTTP traffic
- One or more NestJS worker processes for BullMQ job processing
- One PostgreSQL database
- One Redis instance or a small Redis deployment suitable for the target load

This keeps the system small enough for startup operations while still supporting horizontal application scaling when traffic grows.

## Internal Communication Strategy

Communication inside the monolith is synchronous for most business operations. A booking request enters the API layer, passes through the Booking Module, and uses PostgreSQL transactions to enforce consistency.

Asynchronous communication is reserved for work that does not need to complete during the request lifecycle:

- Reservation timeout cleanup
- Deferred booking expiry handling
- Retryable operational background jobs

The default rule is simple: if the result must be immediately visible to the customer, keep it inside the request and transaction path. If the work can complete slightly later without weakening correctness, move it to BullMQ.

## Future Scalability Toward Microservices

The current design keeps future extraction possible without starting there. If traffic or team structure changes later, the most natural extraction candidates are:

- Booking workflow as its own service
- Voucher service if promotion logic becomes more complex
- Background job processing as a separate worker service

The modular monolith boundary rules are the important foundation here. Because modules already communicate through explicit interfaces and not by shared shortcuts, future extraction can be done around those seams instead of rewriting the whole system.

## High-Level Architecture Diagram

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

## Architectural Trade-Offs

The main trade-off is deliberate simplicity versus eventual scale. A modular monolith is easier to operate and reason about, but it requires discipline to keep boundaries clean. That trade-off is acceptable here because the project scope is centered on correctness, not on distributed-system scale.

The architecture favors strong booking correctness, explicit module boundaries, and pragmatic infrastructure choices over early microservice decomposition.
