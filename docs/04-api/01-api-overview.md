# API Overview

## Scope

This API section covers the local startup backend assignment only. It documents the minimum API surface needed to support the booking lifecycle, payment simulation, and operator dashboard workflows. It does not describe enterprise governance, real payment providers, or distributed APIs.

## Base URL

| Environment | Base URL                    |
| ----------- | --------------------------- |
| Local       | `http://localhost:3000/api` |

## API Groups

| Group    | Purpose                                                                                 |
| -------- | --------------------------------------------------------------------------------------- |
| Auth     | Authenticate operator users with lightweight JWT bearer auth                            |
| Concerts | Browse published concerts, create drafts, and publish concerts                          |
| Bookings | Reserve inventory, track status, cancel unpaid bookings, and complete simulated payment |
| Vouchers | Create voucher campaigns and validate voucher usage                                     |

## Minimum Required API Set

The documented endpoints below are the baseline assignment scope.

- `POST /auth/login`
- `GET /concerts`
- `GET /concerts/:id`
- `POST /concerts`
- `POST /concerts/:id/publish`
- `POST /bookings`
- `GET /bookings`
- `GET /bookings/:bookingCode`
- `PATCH /bookings/:bookingCode/status`
- `POST /bookings/:bookingCode/cancel`
- `POST /bookings/:bookingCode/pay`
- `POST /vouchers`

The scope is intentionally small, but every endpoint above should be described clearly in Swagger and kept consistent with the lifecycle rules in the architecture docs.

## Authentication Assumptions

| Area            | Assumption                                                                                                                  |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Public/customer | Concert browsing is public. Customer booking APIs may optionally use lightweight bearer auth for booking ownership tracking |
| Operator/admin  | Bearer token is required for management endpoints and manual workflows                                                      |

Authentication is handled with minimal JWT-based auth only. There is no refresh token flow, OAuth, or social login in this assignment scope.

## Auth API

- `POST /auth/login`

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

Most endpoints return a simple JSON object.

```json
{
  "success": true,
  "data": {
    "bookingCode": "BK-20260509-0001",
    "status": "PENDING_PAYMENT"
  }
}
```

When an error happens, return a consistent error body with `code`, `message`, and optional `details`.

## API Modules

| Module  | Notes                                                |
| ------- | ---------------------------------------------------- |
| Auth    | Lightweight JWT login for operator users             |
| Concert | Browse concerts and manage concert drafts/publishing |
| Booking | Create, track, cancel, and pay bookings              |
| Voucher | Manage simple voucher campaigns                      |

## Document Rules

- keep request and response examples small
- prefer endpoint tables over long narrative sections
- keep booking status names aligned with the architecture docs
- treat Redis as coordination only and PostgreSQL as the durable source of truth
