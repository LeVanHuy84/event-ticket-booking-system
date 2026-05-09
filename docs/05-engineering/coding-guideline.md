# Coding Guideline

## Purpose

This project is a small NestJS backend for a concert ticket booking platform. New APIs should stay consistent with the existing booking flow, transaction rules, and response format.

## Project Structure

The current codebase is intentionally small, but new business features should follow a feature-first structure under `src/`.

```text
src/
  app.module.ts
  main.ts
  modules/
    booking/
      booking.controller.ts
      booking.service.ts
      booking.repository.ts
      dto/
      booking.module.ts
    concert/
    voucher/
    payment/
    operations/
```

Practical rule:

- keep HTTP handling in controllers
- keep business rules in services
- keep database access in repositories
- keep reusable request shapes in DTOs

## Controller / Service / Repository Responsibilities

### Controller

- accepts HTTP requests
- validates input through DTOs
- calls a single service method per use case
- maps service results to the API response format
- should not contain inventory or booking rules

### Service

- owns the business workflow
- checks booking status, voucher rules, payment state, and expiration rules
- coordinates transactions
- decides which repository methods to call
- throws domain errors when business rules fail

### Repository

- reads and writes persistent data
- contains database-specific queries
- should not contain HTTP logic
- should not decide business rules

Example flow:

```ts
@Post('/bookings')
createBooking(@Body() dto: CreateBookingDto) {
  return this.bookingService.createBooking(dto);
}
```

## DTO Validation Rules

- validate all request bodies and route params at the boundary
- reject unknown fields for write APIs
- use explicit types for quantities, IDs, dates, and codes
- validate nested objects when a request contains multiple ticket items
- keep DTOs small and purpose-built for one endpoint

Recommended rule set:

- required fields must be marked required
- numeric values must have sensible ranges
- string codes should be trimmed and length-limited
- booking and voucher codes should use a predictable format

Example:

```ts
export class CreateBookingDto {
  @IsUUID()
  concertId: string;

  @IsInt()
  @Min(1)
  ticketQuantity: number;

  @IsOptional()
  @IsString()
  voucherCode?: string;
}
```

## Naming Conventions

- controllers: `BookingController`, `ConcertController`
- services: `BookingService`, `VoucherService`
- repositories: `BookingRepository`, `ConcertRepository`
- DTOs: `CreateBookingDto`, `CancelBookingDto`, `CompletePaymentDto`
- enums/constants: `BookingStatus`, `PaymentStatus`, `VOUCHER_LIMIT`

Keep names aligned with business meaning, not database table names.

## Error Handling Approach

- throw domain errors from services
- translate them to consistent HTTP responses in one place
- use clear error codes for common booking failures
- do not leak raw database errors to clients

Typical cases:

- `BOOKING_NOT_FOUND`
- `BOOKING_ALREADY_PAID`
- `BOOKING_EXPIRED`
- `TICKET_NOT_AVAILABLE`
- `VOUCHER_INVALID`

Example response shape:

```json
{
  "success": false,
  "error": {
    "code": "TICKET_NOT_AVAILABLE",
    "message": "Not enough tickets left for this category"
  }
}
```

## Transaction Handling

Use a database transaction when a request changes more than one durable resource.

Examples:

- create booking + reserve ticket inventory + record voucher usage
- complete payment + update booking status
- cancel booking + restore inventory

Rules:

- do not split a booking mutation into multiple unrelated writes
- keep the transactional scope as small as possible
- re-check current state inside the transaction before updating
- make timeout cleanup idempotent
- inventory reservation should use row-level locking or another concurrency-safe strategy
- booking inventory updates must remain safe under flash-sale traffic and retries

## Idempotency Rules

- booking creation APIs should support idempotency keys
- retries during network timeout should not create duplicate bookings
- the same idempotency key should return the original booking result when possible
- request fingerprints may be stored temporarily to support duplicate detection
- recommended request header: `Idempotency-Key: <uuid>`

Practical rule:

- keep the idempotency check close to the booking transaction so the API can return one durable result for repeated requests

## Response Format Conventions

Keep API responses predictable and easy to consume.

Success:

```json
{
  "success": true,
  "data": {
    "bookingCode": "BK-20260509-0001",
    "status": "PENDING_PAYMENT"
  }
}
```

Error:

```json
{
  "success": false,
  "error": {
    "code": "BOOKING_EXPIRED",
    "message": "Booking has expired"
  }
}
```

Rules:

- use the same envelope shape across customer and operation APIs
- return business-relevant identifiers such as `bookingCode`, `concertId`, and `voucherCode`
- avoid exposing internal entity names directly

## Logging Conventions

Logs should help trace flash-sale issues without becoming noisy.

Log these events:

- booking created
- voucher applied or rejected
- payment completed
- booking expired
- inventory restored
- operator status override

Include useful context:

- `bookingCode`
- `concertId`
- `ticketCategoryId`
- `requestId` or correlation id if available
- `idempotencyKey` for booking creation

Avoid logging:

- passwords or tokens
- full payment payloads
- unnecessary request bodies

## Basic Clean Code Principles

- keep controllers thin
- keep one business use case per service method
- prefer small, named methods over long procedures
- make state transitions explicit
- isolate concurrency-sensitive logic in one place
- add comments only where the booking rule is not obvious

Good example:

- `reserveTickets()`
- `expireBookingIfPending()`
- `applyVoucherIfValid()`

Less useful example:

- `process()`
- `handleData()`

## Implementation Checklist for New APIs

- add DTOs for input validation
- add controller endpoints only for transport concerns
- put booking logic inside services
- wrap inventory and booking mutations in a transaction
- return the standard response envelope
- add unit tests for the business rules and edge cases
