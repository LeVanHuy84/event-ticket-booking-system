# Setup and Run Guide

This guide is for reviewers and interviewers who want to run the backend locally and verify the implemented booking flow quickly.

## 1. Prerequisites

Required software:

- Node.js 22.x or a compatible modern LTS release. The repository does not pin a Node version, so use a current version that works with NestJS 11 and the existing toolchain.
- npm
- PostgreSQL 15 or later
- Redis 7 or later

Optional tools:

- Postman, for importing and exercising the API collection
- Docker, if you want to start PostgreSQL and Redis from `docker-compose.yml`

## 2. Extract & Install

Extract zip and navigate to the project directory:

```bash
cd event-ticket-booking-system
npm install
```

If you prefer Docker for the local dependencies, the repository includes `docker-compose.yml` with PostgreSQL and Redis services.

## 3. Environment Variables

The current implementation reads configuration from `.env.local` and `.env` through Nest Config and Joi validation. Use only the variables that are actually defined in `src/config/*.ts` and `src/config/validation.schema.ts`.

### `.env.example`

```env
NODE_ENV=development
PORT=3000

# PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=password
DB_DATABASE=event_booking

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# Auth
JWT_SECRET=change-me
JWT_EXPIRES_IN=1h

# Queue / booking expiration
QUEUE_NAME=booking-queue
QUEUE_REMOVE_ON_COMPLETE=100
QUEUE_REMOVE_ON_FAIL=50
QUEUE_EXPIRATION_JOB_ATTEMPTS=3
QUEUE_EXPIRATION_JOB_BACKOFF_DELAY_MS=5000
BOOKING_RESERVATION_TIMEOUT_MINUTES=15
```

Notes:

- The code uses `DB_*` variables, not `DATABASE_URL`.
- `BOOKING_RESERVATION_TIMEOUT_MINUTES` controls the pending-payment window.
- Queue settings are consumed by the booking expiration scheduler.
- `JWT_SECRET` is required by config validation even if you are only smoke-testing the API.

## 4. Database Setup

Create a PostgreSQL database that matches `DB_DATABASE` and make sure the credentials match `DB_USERNAME` and `DB_PASSWORD`.

The TypeORM configuration is in `src/config/database.config.ts`:

- development uses `synchronize: true`
- production uses `migrationsRun: true`
- entities are loaded from `src/**/*.entity.ts`

This means local development relies on schema synchronization when the app starts. There is no dedicated migration script in `package.json` yet, so do not run the seed command before the app has created the tables.

Seeding:

- start the app once first (`npm run start:dev`)
- then run `npm run seed:users`, which runs `scripts/seeds/seed-users.ts`

If you use Docker, the included compose file starts PostgreSQL on `localhost:5432` and Redis on `localhost:6379` with the default values shown above.

## 5. Running the Application

Actual scripts from `package.json`:

```bash
npm run start:dev
npm run build
npm run start
```

Behavior to expect:

- default HTTP port: `3000`
- API base path: `http://localhost:3000/api`
- versioned endpoints: `http://localhost:3000/api/v1/...`
- Swagger UI in development: `http://localhost:3000/api/docs`

If you set `PORT`, the app listens on that port instead of `3000`.

## 6. Queue & Redis Requirements

Redis is required for the implemented booking infrastructure:

- Redis backs idempotency caching in `BookingInfrastructureService`
- BullMQ uses Redis for delayed booking expiration jobs
- the booking expiration worker consumes those jobs on startup

Without Redis, the core HTTP request may still start, but these features become unavailable or unreliable:

- cached idempotent booking reuse
- delayed expiration scheduling
- background expiration processing

The actual worker is implemented in `src/modules/booking/services/booking-expiration.worker.ts`.

## 7. API Documentation

Available API docs:

- OpenAPI source: `docs/04-api/swagger.yaml`
- Runtime export: `swagger.yml`
- Swagger UI: `http://localhost:3000/api/docs`
- Postman collection: `postman/event-ticket-booking.postman_collection.json`

Import the Postman collection locally:

1. Open Postman.
2. Select Import.
3. Choose File.
4. Pick `postman/event-ticket-booking.postman_collection.json`.

## 8. Running Tests

Actual test commands from `package.json`:

```bash
npm test
npm run test:cov
npm run test:e2e
npm run test:integration
```

What is covered:

- booking creation
- inventory protection and overselling prevention
- voucher validation and voucher usage lifecycle
- expiration handling
- booking transitions
- BullMQ worker behavior
- idempotency handling

The integration suite is the most useful reviewer check for the booking flow because it exercises the real transaction boundaries and persistence behavior.

## 9. Recommended Local Flow

1. Start PostgreSQL.
2. Start Redis.
3. Configure `.env.local` or `.env`.
4. Run `npm run start:dev`.
5. Import the Postman collection.
6. Create a concert, publish it, create a booking, and verify payment/expiration transitions.

## 10. Troubleshooting

- Redis connection issues: confirm `REDIS_HOST`, `REDIS_PORT`, and `REDIS_PASSWORD`, then check that Redis is reachable before starting the app.
- PostgreSQL connection issues: confirm `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, and `DB_DATABASE`, then verify the database exists.
- Queue not processing: check that Redis is running and that the app started cleanly so the booking expiration worker could connect.
- Port already in use: change `PORT` or stop the process already bound to the port.

If the app starts but bookings do not expire, Redis is the first place to check.
