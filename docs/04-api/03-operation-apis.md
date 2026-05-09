# Management APIs

## Overview

Management APIs support the backend dashboard workflows in this assignment. The focus is resource-oriented management of concerts, vouchers, bookings, and manual logs.

The minimum backoffice API surface is:

- `POST /concerts`
- `POST /concerts/:id/publish`
- `POST /vouchers`
- `GET /bookings`
- `GET /bookings/:bookingCode`
- `PATCH /bookings/:bookingCode/status`

## Authorization

- operator/admin users can access management endpoints
- authorization is handled by bearer auth and role guards
- public/customer users are not expected to use these endpoints

## Common Rules

- management endpoints are for manual workflows only
- changes should go through application logic, not direct SQL edits
- status transitions must stay aligned with the booking lifecycle
- logs should capture the actor, target, and reason when applicable

## Concert Management

| Method | Path                     | Purpose                              | Important request fields                         | Important constraints and rules                                  |
| ------ | ------------------------ | ------------------------------------ | ------------------------------------------------ | ---------------------------------------------------------------- |
| `POST` | `/concerts`              | Create a concert draft               | `title`, `description`, `eventDate`, `venueName` | Create drafts only; the concert is not visible until published   |
| `POST` | `/concerts/{id}/publish` | Publish a concert and its categories | `id` path param                                  | Publishing should only expose complete concert and category data |

### Concert Management Notes

- draft creation is useful for preparing content before sales open
- publish should only be allowed when required concert data is present
- the published flag should control customer visibility

## Voucher Management

| Method | Path        | Purpose                   | Important request fields                                                                    | Important constraints and rules                                                |
| ------ | ----------- | ------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST` | `/vouchers` | Create a voucher campaign | `code`, `discountType`, `discountValue`, `usageQuota`, `perUserLimit`, `startsAt`, `endsAt` | Code must be unique; active window must be valid; usage rules must stay simple |

### Voucher Management Notes

- voucher code should be unique across campaigns
- start and end time must form a valid window
- voucher rules should remain simple: active window, total quota, and per-user limit
- avoid modeling advanced stacking or tiered promotion logic

## Booking Review and Management

| Method  | Path                             | Purpose                        | Important request fields                                   | Important constraints and rules                                                                           |
| ------- | -------------------------------- | ------------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `GET`   | `/bookings`                      | Review bookings                | Optional filters such as `status`, `bookingCode`, `userId` | Keep filtering simple; no heavy reporting assumptions                                                     |
| `GET`   | `/bookings/{bookingCode}`        | Review one booking in detail   | `bookingCode` path param                                   | `bookingCode`, `status`, amounts, items, deadline, timestamps, audit summary                              |
| `PATCH` | `/bookings/{bookingCode}/status` | Update booking status manually | `bookingCode` path param, target `status`, optional reason | Allowed transitions must follow the booking lifecycle; inventory and voucher effects must stay consistent |

### Booking Management Notes

- review lists should support searching by booking code and status
- booking detail endpoints should expose the full durable booking record used for operator review
- manual updates should reject invalid lifecycle transitions
- status changes that cancel unpaid bookings must restore inventory safely
- status changes to `PAID` should only happen when the booking is actually payable

## Management Rules

- manual actions must be applied through application logic, not direct database edits
- published concert data should be stable for customer reads
- booking status changes must preserve inventory correctness
- voucher campaigns should remain quantity-limited and time-limited
- operator logs should record who changed what and why

## Example Management Flow

- manual actions must be applied through application logic, not direct database edits
- published concert data should be stable for customer reads
- booking status changes must preserve inventory correctness
- voucher campaigns should remain quantity-limited and time-limited
- operator logs should record who changed what and why

## Example Management Flow

1. operator creates a concert draft
2. operator publishes the concert when content is ready
3. operator creates a voucher with a time window and usage limits
4. operator reviews bookings and updates a booking only when needed
5. logs capture the manual changes for later review

## Example Payloads

### Concert Draft

```json
{
  "title": "Summer Live 2026",
  "description": "Open-air concert night",
  "eventDate": "2026-08-01T19:00:00.000Z",
  "venueName": "Central Arena"
}
```

### Voucher Campaign

```json
{
  "code": "WELCOME50",
  "discountType": "FIXED_AMOUNT",
  "discountValue": 50000,
  "usageQuota": 100,
  "perUserLimit": 1,
  "startsAt": "2026-05-09T00:00:00.000Z",
  "endsAt": "2026-06-09T23:59:59.000Z"
}
```

### Manual Status Update

```json
{
  "status": "CANCELLED",
  "reason": "Customer requested support cancellation"
}
```

## Response Expectations

- create endpoints should return the newly created or updated record
- list endpoints should return small arrays suitable for the dashboard
- log endpoints should return the most recent manual actions first
