# Database Design

## Scope

This schema is for a startup-scale concert booking backend. PostgreSQL stores the durable truth. The model stays at category-level inventory, with no seat map, and payment is simulated in the application workflow.

The schema focuses on:

- booking correctness
- inventory protection
- voucher usage control
- operator auditability

The schema includes a lightweight users table for booking ownership and operational auditability. Authentication and account lifecycle management are intentionally simplified and remain outside the implementation scope of this assignment.

## Core Tables

### concerts

Stores the published concert catalog.

Key fields:

- `id`
- `title`
- `description`
- `event_date`
- `venue_name`
- `sale_status`
- `created_at`
- `updated_at`

Notes:

- one concert has many ticket categories
- operators publish and manage the concert record

### ticket_categories

Stores sellable categories such as VIP or Standard.

Key fields:

- `id`
- `concert_id`
- `name`
- `price`
- `currency`
- `sort_order`
- `is_active`
- `created_at`
- `updated_at`

Notes:

- belongs to one concert
- can be booked by many booking items
- inventory is tracked per category, not per seat

### ticket_inventory

Stores the quantity state for each category.

Key fields:

- `id`
- `ticket_category_id`
- `total_quantity`
- `reserved_quantity`
- `sold_quantity`
- `available_quantity`
- `published_at`
- `created_at`
- `updated_at`

Notes:

- one row per ticket category
- `available_quantity` is a materialized value updated inside the booking transaction
- inventory changes use pessimistic row-level locking

### users

Stores lightweight domain references for booking ownership and auditability.

Key fields:

- `id`
- `email`
- `password_hash`
- `display_name`
- `role`
- `is_active`
- `created_at`
- `updated_at`

Notes:

- the users table exists primarily for ownership and audit purposes
- authentication and account lifecycle management are intentionally simplified and outside the scope of this assignment
- roles are a small domain reference set: `CUSTOMER`, `OPERATOR`, `ADMIN`

### bookings

Stores the booking header and lifecycle state.

Key fields:

- `id`
- `booking_code`
- `user_id`
- `concert_id`
- `status`
- `idempotency_key`
- `subtotal_amount`
- `discount_amount`
- `total_amount`
- `reserved_at`
- `payment_deadline_at`
- `paid_at`
- `cancelled_at`
- `cancel_reason`
- `created_at`
- `updated_at`

Notes:

- one booking has many booking items
- one booking has status history rows
- one booking can have one payment session
- each booking is owned by a user for customer ownership and auditability
- booking status follows the project lifecycle only

### booking_items

Stores the line items inside a booking.

Key fields:

- `id`
- `booking_id`
- `ticket_category_id`
- `quantity`
- `unit_price`
- `line_total`
- `created_at`

Notes:

- each row belongs to one booking
- each row points to one ticket category
- the same booking-category pair should be unique

### booking_status_history

Stores the audit trail for booking changes.

Key fields:

- `id`
- `booking_id`
- `from_status`
- `to_status`
- `reason`
- `changed_by_type`
- `changed_by_id`
- `created_at`

Notes:

- append-only history table
- useful for debugging and operator review

### vouchers

Stores voucher campaign rules.

Key fields:

- `id`
- `code`
- `description`
- `discount_type`
- `discount_value`
- `usage_quota`
- `per_user_limit`
- `starts_at`
- `ends_at`
- `is_active`
- `created_at`
- `updated_at`

Notes:

- one voucher can be used by many bookings, up to the configured limits
- usage limits are validated in transactions

### voucher_usages

Stores voucher claim, use, and release state.

Key fields:

- `id`
- `voucher_id`
- `user_id`
- `booking_id`
- `status`
- `reserved_at`
- `used_at`
- `released_at`
- `release_reason`
- `created_at`
- `updated_at`

Notes:

- active usage should be unique per voucher and user
- voucher usages are tracked per user to control voucher ownership and reduce abuse
- released rows can remain as audit history
- the booking transaction decides whether usage is reserved, used, or released

### payment_sessions

Stores the simple payment simulation record.

Key fields:

- `id`
- `booking_id`
- `status`
- `started_at`
- `completed_at`
- `created_at`
- `updated_at`

Notes:

- this is not a real gateway integration
- one payment session per booking

### operator_action_logs

Stores manual operator actions.

Key fields:

- `id`
- `operator_id`
- `action_type`
- `target_type`
- `target_id`
- `before_data`
- `after_data`
- `reason`
- `created_at`

Notes:

- used for manual status updates and review actions
- operator actions are attributed to a user identity for auditability
- the target is stored by reference, not by extra relationship tables

## Constraints

Recommended constraints:

- `ticket_categories.concert_id` references `concerts.id`
- `ticket_inventory.ticket_category_id` is unique and references `ticket_categories.id`
- `bookings.idempotency_key` is unique when present
- `booking_items.booking_id` references `bookings.id`
- `booking_items.ticket_category_id` references `ticket_categories.id`
- `booking_status_history.booking_id` references `bookings.id`
- `voucher_usages.voucher_id` references `vouchers.id`
- `voucher_usages.booking_id` references `bookings.id` when linked to a booking
- `bookings.user_id` references `users.id`
- `voucher_usages.user_id` references `users.id`
- `operator_action_logs.operator_id` references `users.id`
- `payment_sessions.booking_id` is unique and references `bookings.id`

Useful CHECK constraints:

- `total_quantity >= 0`
- `reserved_quantity >= 0`
- `sold_quantity >= 0`
- `available_quantity >= 0`
- `quantity > 0` on booking items
- `subtotal_amount >= 0`
- `discount_amount >= 0`
- `total_amount >= 0`
- `payment_deadline_at >= reserved_at`
- `starts_at <= ends_at` for vouchers
- `role` in `users` is one of `CUSTOMER`, `OPERATOR`, `ADMIN`

Recommended uniqueness rules:

- `ticket_categories`: unique `(concert_id, name)`
- `ticket_inventory`: unique `(ticket_category_id)`
- `bookings`: unique `(idempotency_key)` where not null
- `booking_items`: unique `(booking_id, ticket_category_id)`
- `voucher_usages`: partial unique `(voucher_id, user_id)` where `status = 'ACTIVE'`
- `payment_sessions`: unique `(booking_id)`

## ERD

The ERD image is stored in [erd.png](erd.png).

```mermaid
erDiagram
    concerts ||--o{ ticket_categories : has
    ticket_categories ||--|| ticket_inventory : inventory
    concerts ||--o{ bookings : receives

    bookings ||--o{ booking_items : contains
    ticket_categories ||--o{ booking_items : references

    bookings ||--o{ booking_status_history : tracks

    vouchers ||--o{ voucher_usages : used_by
    bookings ||--o| voucher_usages : applies

    bookings ||--o| payment_sessions : payment_for
    users ||--o{ bookings : owns
    users ||--o{ voucher_usages : owns
    users ||--o{ operator_action_logs : performs

    concerts {
        bigint id PK
        varchar title
        text description
        timestamp event_date
        varchar venue_name
        varchar sale_status
        timestamp created_at
        timestamp updated_at
    }

    users {
        bigint id PK
        varchar email
        varchar password_hash
        varchar display_name
        varchar role
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ticket_categories {
        bigint id PK
        bigint concert_id FK
        varchar name
        numeric price
        varchar currency
        int sort_order
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    ticket_inventory {
        bigint id PK
        bigint ticket_category_id FK
        int total_quantity
        int reserved_quantity
        int sold_quantity
        int available_quantity
        timestamp published_at
        timestamp created_at
        timestamp updated_at
    }

    bookings {
        bigint id PK
        varchar booking_code
        bigint user_id FK
        bigint concert_id FK
        varchar status
        varchar idempotency_key
        numeric subtotal_amount
        numeric discount_amount
        numeric total_amount
        timestamp reserved_at
        timestamp payment_deadline_at
        timestamp paid_at
        timestamp cancelled_at
        varchar cancel_reason
        timestamp created_at
        timestamp updated_at
    }

    booking_items {
        bigint id PK
        bigint booking_id FK
        bigint ticket_category_id FK
        int quantity
        numeric unit_price
        numeric line_total
        timestamp created_at
    }

    booking_status_history {
        bigint id PK
        bigint booking_id FK
        varchar from_status
        varchar to_status
        varchar reason
        varchar changed_by_type
        bigint changed_by_id
        timestamp created_at
    }

    vouchers {
        bigint id PK
        varchar code
        text description
        varchar discount_type
        numeric discount_value
        int usage_quota
        int per_user_limit
        timestamp starts_at
        timestamp ends_at
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    voucher_usages {
        bigint id PK
        bigint voucher_id FK
        bigint booking_id FK
        bigint user_id FK
        varchar status
        timestamp reserved_at
        timestamp used_at
        timestamp released_at
        varchar release_reason
        timestamp created_at
        timestamp updated_at
    }

    payment_sessions {
        bigint id PK
        bigint booking_id FK
        varchar status
        timestamp started_at
        timestamp completed_at
        timestamp created_at
        timestamp updated_at
    }

    operator_action_logs {
        bigint id PK
        bigint operator_id FK
        varchar action_type
        varchar target_type
        bigint target_id
        jsonb before_data
        jsonb after_data
        text reason
        timestamp created_at
    }
```
