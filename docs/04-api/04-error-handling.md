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

Keep errors short and actionable. Do not add platform-level error metadata unless it is needed by the assignment.

## Common HTTP Status Usage

| Status | When to use                                                             |
| ------ | ----------------------------------------------------------------------- |
| `400`  | Invalid request fields or invalid business input                        |
| `401`  | Missing or invalid bearer token                                         |
| `403`  | Authenticated user is not allowed to perform the action                 |
| `404`  | Concert, booking, or voucher not found                                  |
| `409`  | Duplicate idempotency key, sold-out inventory, invalid state transition |
| `422`  | Voucher rule failure or other business validation failure               |
| `500`  | Unexpected server failure                                               |

## Booking-Specific Failure Cases

| Case                      | Status | Example code                | Notes                                                                     |
| ------------------------- | ------ | --------------------------- | ------------------------------------------------------------------------- |
| Duplicate booking request | `409`  | `DUPLICATE_IDEMPOTENCY_KEY` | Return the existing booking result if the request was already processed   |
| Inventory sold out        | `409`  | `INSUFFICIENT_INVENTORY`    | Happens when the category no longer has enough available quantity         |
| Invalid voucher           | `422`  | `INVALID_VOUCHER`           | Use for expired, inactive, quota-exceeded, or per-user-limit failures     |
| Booking already final     | `409`  | `INVALID_BOOKING_STATE`     | Example: trying to cancel a `PAID` booking through a normal customer flow |

## Example: Idempotency Conflict

```json
{
  "success": false,
  "error": {
    "code": "DUPLICATE_IDEMPOTENCY_KEY",
    "message": "This booking request was already processed"
  }
}
```

## Example: Inventory Sold Out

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

## Example: Invalid Voucher

```json
{
  "success": false,
  "error": {
    "code": "INVALID_VOUCHER",
    "message": "Voucher is inactive or outside its valid window"
  }
}
```
