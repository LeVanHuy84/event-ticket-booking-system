# Concert Ticket Booking Platform

Backend-focused NestJS assignment for a concert ticket booking platform. The repository documents a startup-scale booking system designed to handle flash-sale traffic, protect inventory correctness, and support both customer booking flows and internal operation workflows.

## Project Overview

This project covers the backend for a concert ticket booking platform where customers browse concerts, reserve ticket categories, apply vouchers, and track booking status. Operators and administrators use separate workflows to publish concerts, manage inventory, review bookings, and handle manual status updates.

The documented design focuses on flash-sale pressure: preventing overselling, rejecting duplicate booking retries, protecting voucher usage, and expiring unpaid reservations safely. Expiration is handled asynchronously so the request path stays responsive under load.

## Business Context

The assignment models a startup launch scenario with limited ticket inventory, multiple ticket categories, promotional vouchers, and peak traffic concentrated around high-demand concert sales. The platform is expected to support both customer-facing booking and internal operational control without overengineering the solution into microservices or distributed infrastructure.

## Key Features

- Customer booking flow with concert browsing, ticket reservation, voucher application, booking tracking, cancellation, and simulated payment completion.
- Operation workflows for creating and publishing concerts, creating voucher campaigns, reviewing bookings, and applying controlled manual status changes.
- Flash-sale protection through transactional booking logic, idempotency handling, and asynchronous reservation timeout cleanup.
- Category-based ticket inventory with durable booking state and booking status history.

## Architecture Summary

The documented architecture is a NestJS modular monolith. All business capabilities live in one deployable backend, with feature boundaries for Concert, Booking, Voucher, Payment Simulation, and Operation workflows.

PostgreSQL is the source of truth for durable business data. Redis is used for ephemeral coordination such as idempotency and short-lived request protection. BullMQ handles delayed expiration jobs and other retryable background work. The booking flow is transactional: inventory reservation, voucher validation, booking creation, and audit writes are committed together or rolled back together.

The system explicitly avoids microservices, CQRS, event sourcing, and multi-region patterns in the current scope.

## Technology Stack

- NestJS
- TypeScript
- PostgreSQL
- Redis
- BullMQ
- Jest
- ESLint and Prettier
- OpenAPI / Swagger documentation

## Project Structure

```text
.
├── src/
├── test/
├── docs/
│   ├── 01-project-overview/
│   ├── 02-architecture/
│   ├── 03-database/
│   ├── 04-api/
│   └── 05-engineering/
├── package.json
├── nest-cli.json
├── tsconfig.json
├── tsconfig.build.json
└── eslint.config.mjs
```

## Setup & Run Locally

```bash
npm install
```

Set the port if needed. The bootstrap code reads `PORT` and defaults to `3000`.

PowerShell example:

```powershell
$env:PORT = 3000
npm run start:dev
```

Common local commands:

```bash
npm run start:dev
npm run start
npm run build
npm test
npm run test:e2e
```

The current repository does not define migration, seed, or worker scripts in `package.json` yet. When the documented database and queue implementation is added, run those tasks from the corresponding project scripts.

## Environment Variables

The current bootstrap only uses:

- `PORT` - HTTP port for the NestJS application, default `3000`

The documented backend design also assumes PostgreSQL, Redis, and BullMQ configuration once those modules are wired into the implementation. Those environment variables are not defined in the current scaffold.

## Running Tests

```bash
npm test
npm run test:watch
npm run test:cov
npm run test:e2e
```

The engineering docs prioritize tests around booking correctness, inventory protection, voucher validation, expiration handling, idempotency, and operator status changes.

## API Documentation

- OpenAPI document: `docs/04-api/swagger.yaml`
- Documented local base URL: `http://localhost:3000/api`

Swagger UI is not wired into the current bootstrap code, so the OpenAPI file is the canonical API contract in this repository.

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
| Coding guideline            | [docs/05-engineering/coding-guideline.md](docs/05-engineering/coding-guideline.md)                               |
| Queue processing            | [docs/05-engineering/queue-processing.md](docs/05-engineering/queue-processing.md)                               |
| Testing strategy            | [docs/05-engineering/testing-strategy.md](docs/05-engineering/testing-strategy.md)                               |

## Assumptions & Trade-offs

- Modular monolith instead of microservices to keep the assignment practical and easier to run locally.
- PostgreSQL as the durable source of truth for bookings, inventory, vouchers, and audit data.
- Redis for ephemeral coordination and idempotency support, not as the source of truth.
- BullMQ for delayed expiration and other retryable background tasks.
- Category-based inventory instead of seat-level reservation.
- Payment is simulated, not integrated with a real gateway.

## Current Limitations

- No real payment gateway integration.
- No seat-map or seat-level reservation model.
- No multi-region deployment design.
- No advanced analytics or reporting dashboard.
- No microservices split in the current scope.
- No detailed authentication provider integration beyond bearer-token assumptions in the API docs.

## Future Improvements

- Integrate a real payment gateway.
- Add richer inventory visibility during flash-sale traffic.
- Add rate limiting and stronger operational protection around hot booking paths.
- Improve observability for booking, expiration, and operator workflows.
- Add more robust distributed inventory coordination only if the scale justifies it.
