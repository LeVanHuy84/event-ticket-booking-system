# Customer APIs

## Overview

Customer APIs cover browsing concerts, creating bookings, checking booking status, cancelling bookings, and completing the simulated payment transition. All booking operations follow the simplified lifecycle used in the architecture docs.

## Customer Capabilities

Through the Customer APIs, users can:

- **Browse concerts** - View a list of all published concerts available for booking
- **View ticket categories and prices** - See available ticket categories, prices, and real-time ticket availability for each concert
- **Reserve tickets** - Create a booking request to reserve tickets for a selected category and quantity
- **Apply promotional vouchers** - Use promotional voucher codes during booking to get discounts
- **Track booking status** - Monitor the status of their booking throughout its lifecycle (RECEIVED, PENDING_PAYMENT, PAID, or CANCELLED)

The minimum customer API surface is:

- `GET /concerts` (with pagination)
- `GET /concerts/:id`
- `POST /bookings`
- `GET /bookings/:bookingCode`
- `POST /bookings/:bookingCode/cancel`
- `POST /bookings/:bookingCode/pay`

## Common Response Notes

Most customer endpoints return a small wrapper with `success` and `data`. For failures, use the shared error shape from the error-handling document.

Common booking fields:

- `bookingCode`
- `status`
- `subtotalAmount`
- `discountAmount`
- `totalAmount`
- `reservedAt`
- `paymentDeadlineAt`

## Concert APIs

| Method | Path            | Purpose                                    | Query Params                                      | Important response fields                                                          | Notes                                      |
| ------ | --------------- | ------------------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------ |
| `GET`  | `/concerts`     | List published concerts (paginated)        | `page` (default 1), `limit` (default 20, max 100) | Array of concerts with `id`, `title`, `eventDate`, `venueName`, categories summary | Only published concerts should be returned |
| `GET`  | `/concerts/:id` | Get one concert with its ticket categories | none                                              | Concert details, categories, category availability                                 | Category-level inventory only; no seat map |

### Concert Notes

- list responses should only include published concerts
- detail responses include active ticket categories with pricing and real-time availability
- availableQuantity is calculated as: totalQuantity - reservedQuantity
- category data is stable per concert; do not cache for more than 30 seconds due to concurrent bookings
- category-level inventory only; no seat-map or row/seat-level detail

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

| Method | Path                            | Purpose                                | Important request fields                                                                      | Important response fields                                               | Notes                                                                              |
| ------ | ------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `POST` | `/bookings`                     | Create a booking and reserve inventory | `concertId`, `ticketCategoryId`, `quantity`, optional `voucherCode`, optional idempotency key | `bookingCode`, `status`, `reservedAt`, `paymentDeadlineAt`, item totals | Must reject sold-out requests, invalid vouchers, and duplicate idempotent requests |
| `GET`  | `/bookings/:bookingCode`        | Track a booking                        | `bookingCode` path param                                                                      | `bookingCode`, `status`, amounts, items, deadline, timestamps           | Customer lookup uses booking code, not internal ID                                 |
| `POST` | `/bookings/:bookingCode/cancel` | Cancel an unpaid booking               | `bookingCode` path param, optional cancel reason                                              | Updated `status`, `cancelledAt`                                         | Only unpaid bookings can be cancelled by the customer flow                         |

### Booking Notes

- create booking should lock and reserve inventory in one transaction
- booking quantity must be positive
- voucher validation should fail fast when the voucher is inactive, expired, or over limit
- cancellation should not change a paid booking through the normal customer flow
- booking tracking should expose the current durable state, not a client-side estimate
- booking tracking should include the full durable booking shape when available, including `items`, `paidAt`, `cancelledAt`, and `cancelReason`
- cancellation should map to `CANCELLED` and never introduce a separate public expired state

## Payment Simulation

| Method | Path                         | Purpose                                                     | Important request fields | Important response fields | Notes                                                      |
| ------ | ---------------------------- | ----------------------------------------------------------- | ------------------------ | ------------------------- | ---------------------------------------------------------- |
| `POST` | `/bookings/:bookingCode/pay` | Mark a pending booking as paid in the local assignment flow | `bookingCode` path param | `status: PAID`, `paidAt`  | This is a simulation endpoint, not a real gateway callback |

### Payment Simulation Notes

- only pending bookings should be completable
- payment completion should not recreate a booking or adjust inventory
- if the booking is already final, the endpoint should reject the request
- the endpoint exists only to complete the assignment flow locally
- payment simulation is intentionally separate from any real gateway integration

## Booking Request Notes

- booking creation should validate category-level inventory in PostgreSQL
- inventory must be reserved atomically in the booking transaction
- voucher usage is optional, but when present it must pass active window, quota, and per-user checks
- booking creation must be idempotent through a request key
- the booking starts at `RECEIVED` and moves to `PENDING_PAYMENT` after reservation succeeds

## Customer Flow Summary

1. customer browses concerts
2. customer selects a category and quantity
3. booking is created and inventory is reserved
4. booking moves to `PENDING_PAYMENT`
5. customer either completes payment or lets the reservation expire
6. the booking ends in `PAID` or `CANCELLED`

## Booking Response Notes

Typical booking response fields:

- `bookingCode`
- `status`
- `subtotalAmount`
- `discountAmount`
- `totalAmount`
- `reservedAt`
- `paymentDeadlineAt`
- `items[]`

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

### Example Booking Tracking Response

```json
{
  "success": true,
  "data": {
    "bookingCode": "BK-20260509-0001",
    "status": "PENDING_PAYMENT",
    "items": [
      {
        "ticketCategoryId": 12,
        "quantity": 2,
        "unitPrice": 90000
      }
    ]
  }
}
```
