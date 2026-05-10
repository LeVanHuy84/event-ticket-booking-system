# Management APIs

## Overview

Management APIs support the backend dashboard workflows in this assignment. The focus is resource-oriented management of concerts, vouchers, bookings, and manual logs.

The minimum backoffice API surface is:

- `POST /operations/concerts`
- `POST /operations/concerts/:id/categories`
- `POST /operations/concerts/:id/publish`
- `POST /operations/vouchers`
- `GET /operations/bookings` (with pagination)
- `GET /operations/bookings/:bookingCode`
- `PATCH /operations/bookings/:bookingCode/status`
- `GET /operations/vouchers` (with pagination)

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

| Method | Path                                   | Purpose                              | Important request fields                         | Important constraints and rules                                                       |
| ------ | -------------------------------------- | ------------------------------------ | ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `POST` | `/operations/concerts`                 | Create a concert draft               | `title`, `description`, `eventDate`, `venueName` | Create drafts only; the concert is not visible until published                        |
| `POST` | `/operations/concerts/{id}/categories` | Add ticket category to draft concert | `name`, `price`, `totalQuantity`                 | Can only add to unpublished concerts; prices must be > 0; quantities must be > 0      |
| `POST` | `/operations/concerts/{id}/publish`    | Publish a concert and its categories | `id` path param                                  | Concert must have at least 1 category; publishing locks category definitions in place |

### Concert Management Notes

- draft creation is useful for preparing content before sales open
- ticket categories must be added to a draft concert BEFORE publishing
- price must be a positive integer (in smallest currency unit, e.g. cents)
- totalQuantity is the initial inventory for the category
- categories cannot be modified after publishing; this prevents complex inventory reconciliation
- the published flag should control customer visibility

## Voucher Management

| Method | Path                   | Purpose                   | Query Params                                      | Important request fields                                                                    | Important constraints and rules                                                |
| ------ | ---------------------- | ------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `POST` | `/operations/vouchers` | Create a voucher campaign | none                                              | `code`, `discountType`, `discountValue`, `usageQuota`, `perUserLimit`, `startsAt`, `endsAt` | Code must be unique; active window must be valid; usage rules must stay simple |
| `GET`  | `/operations/vouchers` | List vouchers (paginated) | `page` (default 1), `limit` (default 20, max 100) | none                                                                                        | Lightweight filtering only                                                     |

### Voucher Management Notes

- voucher code should be unique across campaigns
- start and end time must form a valid window
- voucher rules should remain simple: active window, total quota, and per-user limit
- avoid modeling advanced stacking or tiered promotion logic

## Booking Review and Management

| Method  | Path                                        | Purpose                        | Query Params                                                                                  | Important request fields                                   | Important constraints and rules                                                                           |
| ------- | ------------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `GET`   | `/operations/bookings`                      | Review bookings (paginated)    | `page` (default 1), `limit` (default 20, max 100), optional `status`, `bookingCode`, `userId` | none                                                       | Keep filtering simple; no heavy reporting assumptions                                                     |
| `GET`   | `/operations/bookings/{bookingCode}`        | Review one booking in detail   | none                                                                                          | `bookingCode` path param                                   | `bookingCode`, `status`, amounts, items, deadline, timestamps, audit summary                              |
| `PATCH` | `/operations/bookings/{bookingCode}/status` | Update booking status manually | none                                                                                          | `bookingCode` path param, target `status`, optional reason | Allowed transitions must follow the booking lifecycle; inventory and voucher effects must stay consistent |

### Booking Management Notes

- review lists should support searching by booking code and status
- booking detail endpoints should expose the full durable booking record used for operator review
- manual updates should reject invalid lifecycle transitions
- status changes that cancel unpaid bookings must restore inventory safely
- status changes to `PAID` should only happen when the booking is actually payable
- pagination uses `page` and `limit` query parameters for list endpoints
- list response includes pagination metadata in `meta` field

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
- list endpoints should return paginated results with `data`, `meta` fields
- list response metadata includes `page`, `limit`, `totalItems`, `totalPages`
- log endpoints should return the most recent manual actions first

## Example Paginated Responses

### Bookings List Response

```json
{
  "success": true,
  "data": [
    {
      "bookingCode": "BK-20260509-0001",
      "status": "PENDING_PAYMENT",
      "totalAmount": 180000,
      "reservedAt": "2026-05-09T09:15:00.000Z",
      "paymentDeadlineAt": "2026-05-09T10:15:00.000Z"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 256,
    "totalPages": 13
  }
}
```

### Vouchers List Response

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "code": "WELCOME50",
      "discountType": "FIXED_AMOUNT",
      "discountValue": 50000,
      "usageQuota": 100,
      "usedCount": 45
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 12,
    "totalPages": 1
  }
}
```
