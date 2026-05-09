# State Transitions

## Booking Lifecycle

The booking lifecycle is intentionally simple:

- `RECEIVED`
- `PENDING_PAYMENT`
- `PAID`
- `CANCELLED`

There is no separate refund state, seat state, or external payment gateway state in the current scope.

## Transition Summary

| Current State     | Action                          | Next State        | Notes                                                                    |
| ----------------- | ------------------------------- | ----------------- | ------------------------------------------------------------------------ |
| none              | create booking request accepted | `RECEIVED`        | Initial persisted booking record                                         |
| `RECEIVED`        | inventory reserved successfully | `PENDING_PAYMENT` | Ticket inventory reserved, voucher reserved if present                   |
| `PENDING_PAYMENT` | payment completed               | `PAID`            | Final paid booking                                                       |
| `PENDING_PAYMENT` | reservation timeout reached     | `CANCELLED`       | Booking times out, becomes cancelled, and inventory is restored          |
| `RECEIVED`        | validation failure              | `CANCELLED`       | Use when booking is rejected after creation starts but before completion |
| `RECEIVED`        | operator cancel                 | `CANCELLED`       | Controlled manual override                                               |
| `PENDING_PAYMENT` | operator cancel                 | `CANCELLED`       | Releases inventory and voucher usage if needed                           |
| `PAID`            | operator review only            | `PAID`            | No state change unless a valid manual override is allowed by policy      |

## Allowed Transitions

- `RECEIVED` -> `PENDING_PAYMENT`
- `RECEIVED` -> `CANCELLED`
- `PENDING_PAYMENT` -> `PAID`
- `PENDING_PAYMENT` -> `CANCELLED`

These are the only normal transitions in the simplified scope.

## Invalid Transitions

- `PAID` -> `PENDING_PAYMENT`
- `CANCELLED` -> `PENDING_PAYMENT`
- `CANCELLED` -> `PAID`
- `PAID` -> `CANCELLED` through normal customer flow
- `RECEIVED` -> `PAID` without passing through payment waiting and state checks

Invalid transitions should be rejected by application logic and never silently applied.

## Transition Triggers

- Booking request accepted: creates a `RECEIVED` record
- Inventory reservation succeeded: moves to `PENDING_PAYMENT`
- Payment completion confirmed: moves to `PAID`
- Reservation timeout reached: moves to `CANCELLED`
- Operator manual cancellation: moves to `CANCELLED`

## Side Effects

### `RECEIVED` -> `PENDING_PAYMENT`

- Reserve ticket inventory
- Reserve voucher usage when a voucher is present
- Schedule delayed expiration processing
- Store audit history for the transition

### `PENDING_PAYMENT` -> `PAID`

- Mark booking as final
- Keep reserved ticket inventory consumed
- Keep voucher usage consumed
- Record the payment completion event

### `PENDING_PAYMENT` -> `CANCELLED`

- Restore reserved ticket inventory exactly once
- Release voucher usage if it was reserved for this booking and the booking is not final
- Record expiration or cancellation reason
- Keep the transition auditable

### `RECEIVED` -> `CANCELLED`

- Reject the booking path after a validation or operational failure
- Do not leave reserved inventory behind
- Release any provisional voucher hold if one was created

## Consistency Rules

- Cancellation must be idempotent.
- Expiration workers must verify the current durable state before updating.
- Inventory restoration must happen exactly once.
- Voucher release must happen exactly once when the booking does not reach `PAID`.
- A transition must be written to the database only if its preconditions are still valid.
- The final booking state must always match the durable inventory and voucher usage records.

## Manual Override Behavior

Operator overrides should use the same transition rules as automated flows unless an explicit operational exception is approved by the application policy.

- An operator may cancel a pending booking.
- An operator may review a paid booking without changing its state.
- An operator cannot use a manual update to skip required consistency checks.
- Every override must be written to audit history.

## Mermaid State Diagram

```mermaid
stateDiagram-v2
    [*] --> RECEIVED: create booking
    RECEIVED --> PENDING_PAYMENT: inventory reserved
    RECEIVED --> CANCELLED: validation failure or operator cancel
    PENDING_PAYMENT --> PAID: payment completed
    PENDING_PAYMENT --> CANCELLED: reservation timeout or operator cancel
    PAID --> [*]
    CANCELLED --> [*]
```

## Notes on State Handling

- `RECEIVED` is a real persisted starting point, not just an in-memory placeholder.
- `PENDING_PAYMENT` means ticket inventory is already reserved.
- `PAID` is terminal for the current scope.
- `CANCELLED` covers both customer-facing rejection and timeout-based cancellation outcomes in the simplified lifecycle.
- The worker that handles reservation timeout must read the latest state before mutating anything.
