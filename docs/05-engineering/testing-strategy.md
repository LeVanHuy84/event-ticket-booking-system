# Testing Strategy

## Purpose

This platform is a 48-hour backend assignment, so the testing strategy should protect the highest-risk booking flows rather than aim for full coverage.

## Testing Scope

Focus on the parts that can break revenue or inventory correctness:

- booking creation
- ticket reservation and release
- voucher validation
- payment completion
- booking expiration
- operator status changes
- idempotency and retry behavior

Do not try to test every framework wrapper or every trivial branch.

## Test Layers

### Unit Tests

Use unit tests for business rules that can be checked without HTTP or a real database.

Good unit test targets:

- booking status transitions
- voucher eligibility rules
- expiration checks
- duplicate request detection logic
- inventory availability checks

What to mock:

- repositories
- clock/time provider
- queue/job scheduler
- external payment simulation boundaries

### Integration Tests

Use integration tests for service + repository workflows and transaction behavior.

Good integration test targets:

- create booking inside a transaction
- reserve and restore ticket inventory
- apply voucher and persist usage
- mark booking as paid
- expire unpaid bookings

These tests should prove the data changes are correct, especially when multiple updates happen in one flow.

### E2E Tests

Use a small number of e2e tests for the main HTTP endpoints.

Keep e2e coverage focused on:

- request validation
- response envelope
- status code mapping
- top-level booking lifecycle paths

## Test Folder Structure

Current repository structure:

```text
test/
  app.e2e-spec.ts
  jest-e2e.json
```

Recommended structure as the project grows:

```text
src/
  modules/
    booking/
      booking.service.spec.ts
      booking.controller.spec.ts
    voucher/
      voucher.service.spec.ts

test/
  app.e2e-spec.ts
  bookings.e2e-spec.ts
  vouchers.e2e-spec.ts
```

Rule of thumb:

- `*.spec.ts` for unit or integration tests near the code
- `test/*.e2e-spec.ts` for full request/response tests

## How To Run Tests Locally

From `package.json`:

- `npm test` runs unit tests
- `npm run test:watch` runs unit tests in watch mode
- `npm run test:cov` generates coverage output
- `npm run test:e2e` runs end-to-end tests
- `npm run test:debug` helps debug a failing Jest test

Useful local workflow:

1. run the focused spec file first
2. run the full unit suite
3. run e2e tests for the booking flow
4. check coverage only after the core flow is stable

## Critical Business Scenarios To Test

### Ticket Overselling Prevention

- two concurrent booking requests should not consume more tickets than available
- the second request must fail cleanly when inventory is exhausted
- reservation must be done inside a transaction

### Duplicate Booking Retries

- repeating the same booking request with the same idempotency key should not create a second booking
- retry after a timeout should return the original result or a safe conflict response

### Voucher Validation

- reject expired vouchers
- reject vouchers above usage limit
- reject vouchers for the wrong concert or category if that is part of the rule
- reject repeated voucher reuse when the voucher is single-use

### Booking Expiration

- unpaid bookings should expire after the reservation window
- expired bookings should release inventory
- expiration job should be safe to run more than once

### Concurrency-Sensitive Workflows

- concurrent booking creation for the same concert category
- payment completion racing with expiration
- cancel racing with payment completion
- operator status changes should not break booking invariants

## Non-Functional Test Considerations

- flash-sale traffic spikes can expose latency and retry issues
- concurrent booking bursts can reveal overselling or lock contention problems
- queue backlog growth can delay expiration and notification jobs
- database lock contention can surface under hot concert sales

Full-scale performance testing is outside the assignment scope.

Later, tools like k6 or Artillery could be used to stress the booking flow more realistically.

## Example Test Cases

- create booking with enough inventory returns `PENDING_PAYMENT`
- create booking when only one ticket remains and two requests arrive concurrently only succeeds once
- booking created with invalid voucher returns `VOUCHER_INVALID`
- duplicate `POST /bookings` with the same idempotency key returns the same booking code
- unpaid booking becomes `CANCELLED` or `EXPIRED` after the timeout job runs
- completing payment after expiration is rejected

## Coverage Expectations

For this assignment, the goal is practical confidence, not perfect numbers.

Prioritize:

- business rule coverage for booking correctness
- regression coverage for edge cases
- a few high-value e2e tests over broad but shallow coverage

A reasonable result is strong coverage in the booking service and lighter coverage in low-risk glue code.
