# API Document

# API Overview

## Scope

This API section covers the local startup backend assignment only. It documents the minimum API surface needed to support the booking lifecycle, payment simulation, and operator dashboard workflows. It does not describe enterprise governance, real payment providers, or distributed APIs.

## Base URL

| Environment | Base URL |
| --- | --- |
| Local | `http://localhost:3000/api` |

## API Groups

| Group | Purpose |
| --- | --- |
| Auth | Authenticate operator users with lightweight JWT bearer auth |
| Concerts | Browse published concerts, create drafts, and publish concerts |
| Bookings | Reserve inventory, track status, cancel unpaid bookings, and complete simulated payment |
| Vouchers | Create voucher campaigns and validate voucher usage |

## API Organization

### Customer APIs

- `GET /concerts`
- `GET /concerts/:id`
- `POST /bookings`
- `GET /bookings/:bookingCode`
- `POST /bookings/:bookingCode/cancel`
- `POST /bookings/:bookingCode/pay`

### Operation APIs

- `POST /auth/login`
- `POST /operations/concerts`
- `POST /operations/concerts/:id/categories`
- `POST /operations/concerts/:id/publish`
- `GET /operations/bookings`
- `GET /operations/bookings/:bookingCode`
- `PATCH /operations/bookings/:bookingCode/status`
- `POST /operations/vouchers`
- `GET /operations/vouchers`

## Authentication Assumptions

| Area | Assumption |
| --- | --- |
| Public/customer | Concert browsing is public. Customer booking APIs may optionally use lightweight bearer auth for booking ownership tracking |
| Operator/admin | Bearer token is required for management endpoints and manual workflows |

Authentication is handled with minimal JWT-based auth only. There is no refresh token flow, OAuth, or social login in this assignment scope.

## Auth API

### `POST /auth/login`

Example request:

```json
{
  "email": "operator@example.com",
  "password": "password"
}
```

Example response:

```json
{
  "success": true,
  "data": {
    "accessToken": "jwt-token",
    "user": {
      "id": 1,
      "email": "operator@example.com",
      "role": "OPERATOR"
    }
  }
}
```

## Idempotency

Booking creation should accept an idempotency key. Repeated requests with the same key must return the same booking result instead of creating a second booking.

## Response Shape

```json
{
  "success": true,
  "data": {
    "bookingCode": "BK-20260509-0001",
    "status": "PENDING_PAYMENT"
  }
}
```

## Pagination Standard

| Query Param | Type | Default | Notes |
| --- | --- | --- | --- |
| page | integer | 1 | starts from 1 |
| limit | integer | 20 | max 100 |

| Meta Field | Type | Notes |
| --- | --- | --- |
| page | integer | current page number |
| limit | integer | items per page |
| totalItems | integer | total number of items |
| totalPages | integer | total number of pages |

Example paginated response:

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "Summer Live 2026",
      "eventDate": "2026-08-01T19:00:00.000Z",
      "venueName": "Central Arena"
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 125,
    "totalPages": 7
  }
}
```

---

# Customer APIs

## Overview

Customer APIs cover browsing concerts, creating bookings, checking booking status, cancelling bookings, and completing the simulated payment transition.

## Customer Capabilities

- Browse concerts
- View ticket categories and prices
- Reserve tickets
- Apply promotional vouchers
- Track booking status

## Concert APIs

| Method | Path | Purpose | Query Params | Important response fields | Notes |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/concerts` | List published concerts | `page`, `limit` | `id`, `title`, `eventDate`, `venueName` | Only published concerts returned |
| `GET` | `/concerts/:id` | Get one concert with categories | none | categories, availability | Category-level inventory only |

### Example Concert List Response

```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "title": "Summer Live 2026",
      "eventDate": "2026-08-01T19:00:00.000Z",
      "venueName": "Central Arena",
      "saleStatus": "ON_SALE",
      "categoryCount": 3
    }
  ],
  "meta": {
    "page": 1,
    "limit": 20,
    "totalItems": 42,
    "totalPages": 3
  }
}
```

## Booking APIs

| Method | Path | Purpose | Important request fields | Important response fields | Notes |
| --- | --- | --- | --- | --- | --- |
| `POST` | `/bookings` | Create booking | `concertId`, `ticketCategoryId`, `quantity`, `voucherCode` | `bookingCode`, `status`, `paymentDeadlineAt` | Reject sold-out and invalid voucher requests |
| `GET` | `/bookings/:bookingCode` | Track booking | `bookingCode` | `status`, `items`, timestamps | Lookup by booking code |
| `POST` | `/bookings/:bookingCode/cancel` | Cancel unpaid booking | optional reason | `status`, `cancelledAt` | Only unpaid bookings cancellable |

### Payment Simulation

| Method | Path | Purpose | Notes |
| --- | --- | --- | --- |
| `POST` | `/bookings/:bookingCode/pay` | Mark booking as paid | Simulated payment endpoint |

### Example Booking Request

```json
{
  "concertId": 1,
  "ticketCategoryId": 12,
  "quantity": 2,
  "voucherCode": "WELCOME50"
}
```

### Example Booking Response

```json
{
  "success": true,
  "data": {
    "bookingCode": "BK-20260509-0001",
    "status": "PENDING_PAYMENT",
    "totalAmount": 180000,
    "paymentDeadlineAt": "2026-05-09T10:15:00.000Z"
  }
}
```

---

# Management APIs

## Overview

Management APIs support the internal dashboard workflows.

## Authorization

- Operator/admin users can access management endpoints
- Authorization uses bearer auth and role guards

## Concert Management

| Method | Path | Purpose | Important request fields | Rules |
| --- | --- | --- | --- | --- |
| `POST` | `/operations/concerts` | Create concert draft | `title`, `description`, `eventDate`, `venueName` | Draft only |
| `POST` | `/operations/concerts/{id}/categories` | Add category | `name`, `price`, `totalQuantity` | Only unpublished concerts |
| `POST` | `/operations/concerts/{id}/publish` | Publish concert | none | Must have categories |

### Example Concert Draft

```json
{
  "title": "Summer Live 2026",
  "description": "Open-air concert night",
  "eventDate": "2026-08-01T19:00:00.000Z",
  "venueName": "Central Arena"
}
```

## Voucher Management

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/operations/vouchers` | Create voucher campaign |
| `GET` | `/operations/vouchers` | List vouchers |

### Example Voucher Campaign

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

## Booking Review and Management

| Method | Path | Purpose | Notes |
| --- | --- | --- | --- |
| `GET` | `/operations/bookings` | Review bookings | Supports pagination |
| `GET` | `/operations/bookings/{bookingCode}` | Review booking detail | Full durable record |
| `PATCH` | `/operations/bookings/{bookingCode}/status` | Manual status update | Must follow lifecycle rules |

### Example Manual Status Update

```json
{
  "status": "CANCELLED",
  "reason": "Customer requested support cancellation"
}
```

### Example Bookings List Response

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

---

# Error Handling

## Standard Error Shape

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_INVENTORY",
    "message": "Requested ticket quantity is not available",
    "details": {
      "availableQuantity": 0
    }
  }
}
```

## Common HTTP Status Usage

| Status | When to use |
| --- | --- |
| `400` | Invalid request fields |
| `401` | Missing or invalid bearer token |
| `403` | Forbidden |
| `404` | Resource not found |
| `409` | Conflict or invalid state transition |
| `422` | Business validation failure |
| `500` | Unexpected server failure |

## Booking-Specific Failure Cases

| Case | Status | Example code |
| --- | --- | --- |
| Duplicate booking request | `409` | `DUPLICATE_IDEMPOTENCY_KEY` |
| Inventory sold out | `409` | `INSUFFICIENT_INVENTORY` |
| Invalid voucher | `422` | `INVALID_VOUCHER` |
| Booking already final | `409` | `INVALID_BOOKING_STATE` |

### Example Inventory Sold Out

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_INVENTORY",
    "message": "Requested ticket quantity is not available",
    "details": {
      "requestedQuantity": 2,
      "availableQuantity": 0
    }
  }
}
```
