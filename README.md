# Concert Ticket Booking Platform

Backend-focused NestJS assignment for a concert ticket booking platform. This repository reflects the actual implemented codebase: a modular monolith that supports concert publishing, ticket-category inventory, voucher validation, booking lifecycle transitions, idempotency, and delayed expiration handling.

## Project Overview

This project covers the backend for a concert ticket booking platform where customers browse published concerts, reserve ticket categories, apply vouchers, create bookings, and complete payment in a simplified local flow. Operators use separate workflows to publish concerts, manage ticket categories, review bookings, and apply controlled manual status updates.

The implemented system is built for flash-sale pressure: prevent overselling, reject duplicate booking retries, protect voucher usage, and expire unpaid reservations safely. Expiration is handled asynchronously so the request path stays responsive under load.

## Business Context

The assignment models a startup launch scenario with limited ticket inventory, multiple ticket categories, promotional vouchers, and peak traffic concentrated around high-demand concert sales. The implementation intentionally stays inside a single NestJS backend instead of introducing microservices or distributed infrastructure that the current scope does not need.

## Technology Stack

- NestJS
- TypeScript
- PostgreSQL
- Redis
- BullMQ
- Jest
- ESLint and Prettier
- OpenAPI / Swagger

## Implemented Modules

### Concert Module

Supports concert draft creation, ticket-category creation, publishing concerts for customer visibility, and customer-facing listing/detail retrieval for published concerts. Inventory is initialized at the category level when categories are created.

### Booking Module

Implements the end-to-end booking lifecycle: create bookings, attach booking items, reserve and restore inventory, validate vouchers, track status history, handle idempotency, process expiration jobs, and support customer/operator status transitions.

### Voucher Module

Supports voucher creation, listing, activation/deactivation, public voucher lookup, and booking-time voucher validation. Voucher usage is tracked separately so reservations can later be consumed or released by booking transitions.

### Local Payment Session Tracking

Tracks a booking payment session using a local `PaymentSession` entity. The current flow updates session state inside the booking lifecycle and does not integrate with an external payment gateway.

## Booking Flow Implementation

The implemented booking flow is:

1. Validate the concert and ticket category.
2. Reserve inventory transactionally.
3. Validate the voucher if one is provided.
4. Create the booking.
5. Create booking items.
6. Create voucher usage.
7. Create the payment session.
8. Transition the booking to `PENDING_PAYMENT`.
9. Enqueue the expiration job through BullMQ.
10. Restore inventory and release voucher usage if the booking expires.
11. Consume reserved inventory and voucher usage when payment is completed.

The booking service and transition service keep these steps inside transaction boundaries so the booking, inventory, voucher, payment-session, and status-history writes move together.

## Concurrency & Consistency

The codebase uses PostgreSQL as the source of truth and wraps booking writes in TypeORM transactions. Booking and inventory reads that participate in mutation paths use pessimistic write locks to protect hot rows and reduce race conditions during flash-sale traffic.

Idempotency is handled with both Redis caching and database uniqueness checks on the idempotency key. Redis is used as ephemeral coordination, not as durable business storage. BullMQ delayed jobs are used for booking expiration so unpaid reservations can be cleaned up asynchronously.

Inventory protection is category-based rather than seat-based, which keeps the concurrency model simpler while still preventing overselling. The repository-level integration tests cover high-contention booking attempts to verify that the protection works under load.

## Engineering Quality

- Modular architecture with feature boundaries for concert, booking, voucher, payment, and supporting auth infrastructure.
- Transactional services that keep business mutations atomic.
- Separation of concerns between controllers, services, repositories, state rules, and infrastructure helpers.
- Repository/service layering that keeps persistence details out of the controllers.
- Centralized exception handling and domain/application error mapping.
- DTO validation with Nest validation pipes and class-validator support.
- Swagger-first API contract, with the OpenAPI definition exported from the actual application bootstrap in development.

## Project Structure

```text
.
├── src/
│   ├── common/
│   ├── config/
│   ├── modules/
│   │   ├── auth/
│   │   ├── booking/
│   │   ├── concert/
│   │   ├── payment/
│   │   └── voucher/
│   ├── queue/
│   ├── redis/
│   ├── app.module.ts
│   └── main.ts
├── test/
│   ├── integration/
│   │   └── booking/
│   ├── app.e2e-spec.ts
│   └── jest-e2e.json
├── docs/
│   ├── 01-project-overview/
│   ├── 02-architecture/
│   ├── 03-database/
│   ├── 04-api/
│   └── 05-engineering/
├── postman/
│   └── event-ticket-booking.postman_collection.json
├── package.json
├── nest-cli.json
├── tsconfig.json
├── tsconfig.build.json
└── eslint.config.mjs
```

## Local Development

Install dependencies:

```bash
npm install
```

The application reads environment variables from `.env.local` and `.env`. At minimum, local runs need PostgreSQL credentials and a JWT secret. The implemented booking flow also expects Redis to be available so idempotency caching and BullMQ expiration jobs can run.

Required configuration is defined in `src/config/validation.schema.ts` and includes:

- `DB_USERNAME`
- `DB_PASSWORD`
- `DB_DATABASE`
- `JWT_SECRET`

Common optional values include:

- `PORT`
- `DB_HOST`
- `DB_PORT`
- `REDIS_HOST`
- `REDIS_PORT`
- `BOOKING_RESERVATION_TIMEOUT_MINUTES`

Run the app locally:

```bash
npm run start:dev
```

Other useful scripts:

```bash
npm run start
npm run build
npm run seed:users
```

## Testing

The repository includes integration tests and a small end-to-end smoke check. The main coverage is focused on backend booking, inventory, voucher, and expiration flows rather than broad production-grade e2e scenarios. Booking/inventory consistency is treated as the highest-risk business area and receives the most targeted validation.

## Test Scope

- Unit coverage is not organized under a dedicated `test/unit` folder in this branch; the repository prioritizes service and repository behavior through targeted Jest-based validation and integration harnesses.
- Integration tests under `test/integration/booking/` validate booking correctness against PostgreSQL-backed persistence, including booking creation, transactional rollback, voucher usage, payment session state, and status history.
- Concurrency scenarios are explicitly tested by running parallel booking attempts against limited ticket inventory and voucher quotas to verify oversell protection and voucher consistency.
- Booking correctness is validated by asserting persisted state after each flow: booking status, inventory reserved/available/sold balances, voucher usage state, payment session lifecycle, and status history transitions.
- BullMQ expiration behavior is validated at the worker/service orchestration level by processing overdue pending bookings, releasing reserved inventory and vouchers, expiring payment sessions, and ensuring repeated expiration runs remain idempotent.
- This repository intentionally prioritizes focused unit/integration validation over broad external e2e coverage within the assignment timeframe.

Run the full test suite:

```bash
npm test
```

Run watch mode or coverage when needed:

```bash
npm run test:watch
npm run test:cov
```

Run the integration suite:

```bash
npm run test:integration
```

Run the end-to-end suite:

```bash
npm run test:e2e
```

The tested business-critical workflows include:

- booking creation
- voucher validation
- inventory protection
- expiration handling
- booking transitions
- BullMQ expiration job handling
- idempotency

The integration suite under `test/integration/booking/` exercises real PostgreSQL-backed persistence and verifies core booking concurrency and state-transition behavior.

## API Documentation

- Canonical OpenAPI source: `docs/04-api/swagger.yaml`
- Runtime Swagger export: `swagger.yml`
- Swagger UI in development: `/api/docs`
- Postman collection: `postman/event-ticket-booking.postman_collection.json`

To import the Postman collection, open Postman and choose Import > File, then select the JSON collection from the `postman/` folder.

## Documentation Index

| Area                        | Document                                                                                                         |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Project overview            | [docs/01-project-overview/overview.md](docs/01-project-overview/overview.md)                                     |
| Business context            | [docs/01-project-overview/business-context.md](docs/01-project-overview/business-context.md)                     |
| Scope                       | [docs/01-project-overview/project-scope.md](docs/01-project-overview/project-scope.md)                           |
| Assumptions and trade-offs  | [docs/01-project-overview/assumptions-and-tradeoffs.md](docs/01-project-overview/assumptions-and-tradeoffs.md)   |
| System architecture         | [docs/02-architecture/01-system-architecture.md](docs/02-architecture/01-system-architecture.md)                 |
| Module design               | [docs/02-architecture/02-module-design.md](docs/02-architecture/02-module-design.md)                             |
| Runtime workflows           | [docs/02-architecture/04-runtime-workflows.md](docs/02-architecture/04-runtime-workflows.md)                     |
| Concurrency and consistency | [docs/02-architecture/05-concurrency-and-consistency.md](docs/02-architecture/05-concurrency-and-consistency.md) |
| Architecture decisions      | [docs/02-architecture/08-architecture-decisions.md](docs/02-architecture/08-architecture-decisions.md)           |
| Database design             | [docs/03-database/01-database-design.md](docs/03-database/01-database-design.md)                                 |
| Transaction strategy        | [docs/03-database/02-transaction-strategy.md](docs/03-database/02-transaction-strategy.md)                       |
| Indexing and consistency    | [docs/03-database/03-indexing-and-consistency.md](docs/03-database/03-indexing-and-consistency.md)               |
| API overview                | [docs/04-api/01-api-overview.md](docs/04-api/01-api-overview.md)                                                 |
| Customer APIs               | [docs/04-api/02-customer-apis.md](docs/04-api/02-customer-apis.md)                                               |
| Operation APIs              | [docs/04-api/03-operation-apis.md](docs/04-api/03-operation-apis.md)                                             |
| Error handling              | [docs/04-api/04-error-handling.md](docs/04-api/04-error-handling.md)                                             |
| Coding guideline            | [docs/05-engineering/coding-guideline.md](docs/05-engineering/coding-guideline.md)                               |
| Queue processing            | [docs/05-engineering/queue-processing.md](docs/05-engineering/queue-processing.md)                               |
| Testing strategy            | [docs/05-engineering/testing-strategy.md](docs/05-engineering/testing-strategy.md)                               |

## Current Implemented Scope

### Implemented

- Booking lifecycle from `RECEIVED` to `PENDING_PAYMENT`, `PAID`, and `CANCELLED`.
- Concert publishing and customer-facing concert listing/detail retrieval.
- Voucher creation, validation, reservation, usage, and release.
- Expiration handling through BullMQ delayed jobs and a worker.
- Operator status updates for booking management.

### Not Implemented

- Real payment gateway integration.
- External authentication provider or SSO integration.
- Seat-level reservation or seat-map management.
- Distributed or microservice-based backend architecture.
- Analytics, reporting, or dashboarding features.

## Assumptions & Trade-offs

- Modular monolith instead of microservices to keep the assignment practical and easier to run locally.
- PostgreSQL as the durable source of truth for bookings, inventory, vouchers, and audit data.
- Redis for ephemeral coordination and idempotency support, not as the source of truth.
- BullMQ for delayed expiration and other retryable background tasks.
- Category-based inventory instead of seat-level reservation.
- Payment is simplified into a local session lifecycle, not integrated with a real gateway.

## Current Limitations

- No real payment gateway integration.
- No seat-map or seat-level reservation model.
- No multi-region deployment design.
- No advanced analytics or reporting dashboard.
- No distributed system split in the current scope.
- External authentication provider is not integrated; only the local auth layer is present.

## Future Improvements

- Integrate a real payment gateway.
- Add richer inventory visibility during flash-sale traffic.
- Add rate limiting and stronger operational protection around hot booking paths.
- Improve observability for booking, expiration, and operator workflows.
- Add more robust distributed inventory coordination only if the scale justifies it.
