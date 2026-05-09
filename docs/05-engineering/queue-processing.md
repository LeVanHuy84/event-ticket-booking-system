# Queue Processing

## Purpose

The platform uses asynchronous processing for work that should not block the booking request path. This is important during flash-sale traffic, when many users hit the system at the same time and the backend must stay responsive.

## Why Queues Matter

Queue-based processing helps with:

- absorbing traffic spikes
- moving slow or retryable work out of the HTTP request
- protecting the database from unnecessary repeated writes
- making timeout and notification work safer to retry

Without queues, the API would do too much synchronously and become slower exactly when demand is highest.

## Sync vs Async Workflows

### Keep Synchronous

These actions should happen in the request path because the user needs an immediate answer:

- validate booking input
- check ticket availability
- reserve inventory
- apply voucher rules
- create the booking record
- validate payment completion request
- cancel a booking explicitly requested by the user

## Queue Technology Assumption

For this assignment, Redis + BullMQ is sufficient.

- the goal is delayed jobs and reliable background processing
- large-scale event streaming is out of scope
- the queue should stay lightweight and practical for the current backend scope

### Move Async

These actions are better handled by jobs or delayed tasks:

- booking expiration cleanup
- restoring inventory after timeout
- sending booking/payment notifications
- retrying failed background work
- logging or auditing side effects that do not affect the immediate booking decision

## Booking Expiration Handling

When a booking is created with a payment window, the system should schedule a delayed job.

Typical flow:

1. create booking in `PENDING_PAYMENT`
2. enqueue expiration job with the booking code and timeout
3. when the delay ends, the worker checks the current booking status
4. if the booking is still unpaid, mark it expired or cancelled and restore inventory

Important rule:

- the worker must re-check state before updating anything
- the job should be safe to run more than once

## Payment Timeout Handling

Payment timeout is similar to booking expiration.

- if payment is not completed before the deadline, the booking should not remain reserved forever
- the queue worker handles the timeout cleanup
- payment completion should still be validated synchronously when the user finishes payment

This keeps the booking lifecycle predictable without leaving inventory locked.

## Notification and Event Processing

Queue jobs can also handle non-critical side effects such as:

- booking confirmation notifications
- payment success notifications
- operator alerts for failed or suspicious bookings

These should not decide the booking outcome. They only react to it.

## Retry Strategy

Use retries for work that can fail transiently.

Good retry candidates:

- temporary queue worker failure
- temporary database connection issue
- notification service failure

Retry rules:

- retry only idempotent jobs
- keep retry counts small
- fail fast for permanent validation errors
- record enough context to debug repeated failures
- workers should be idempotent
- retries or duplicated delivery may happen
- delayed jobs may execute more than once

## Dead-Letter Queue Concept

If a job keeps failing after retries, it should be sent to a dead-letter queue or failure list.

High-level purpose:

- isolate poison messages
- avoid blocking healthy jobs
- give operators a place to inspect failed background work

For this assignment, a high-level DLQ concept is enough. The system does not need a complex ops dashboard for queue recovery.

## Tradeoffs and Limitations

Queues solve:

- burst traffic smoothing
- delayed cleanup
- retryable side effects
- request-path latency reduction

Queues do not solve:

- bad booking logic
- missing transaction boundaries
- duplicate job handling unless the worker is idempotent
- source-of-truth problems in the database

Limitations to keep in mind:

- expiration is not instantaneous
- job processing is eventually consistent
- worker failures can delay cleanup
- the booking state must still be protected by PostgreSQL transactions

## Practical Rule

Use async processing only where it improves resilience or latency.

Do not move core booking decisions into the queue. The queue should support the booking flow, not replace it.
