# Database Schema Verification

## Entity Relationships Summary

### Ownership & Foreign Keys

```
users
├─ 1→* bookings (user_id)
└─ 1→* voucher_usages (user_id)

concerts
├─ 1→* ticket_categories (concert_id)
└─ 1→* bookings (concert_id)

ticket_categories
├─ 1→1 ticket_inventory (unique, cascade create)
└─ 1→* booking_items (ticket_category_id)

bookings
├─ 1→* booking_items (booking_id, cascade)
├─ 1→* booking_status_history (booking_id, cascade)
├─ 1→1 payment_sessions (booking_id, cascade)
├─ 0→1 voucher_usages (booking_id, SET NULL on delete)
├─→ concert (via concert_id)
└─→ user (via user_id)

vouchers
└─ 1→* voucher_usages (voucher_id)

voucher_usages
├─ *→1 vouchers (voucher_id)
├─ *→1 users (user_id)
└─ *→0..1 bookings (booking_id, nullable)
```

## Validation Against Documentation

### Booking States ✓

- RECEIVED: Initial state after request accepted
- PENDING_PAYMENT: After inventory reserved
- PAID: Final paid state (no refunds in scope)
- CANCELLED: Terminal state for expired/cancelled bookings

Only these 4 states allowed per docs/02-architecture/07-state-transitions.md

### Inventory Constraints ✓

- total_quantity: Published amount
- reserved_quantity: Locked by pending bookings
- sold_quantity: From PAID bookings
- available_quantity: Materialized (total - reserved - sold)
- All >= 0 via CHECK constraints

### Voucher Rules ✓

- Single discount_type: FIXED_AMOUNT (per docs)
- usage_quota: Campaign limit
- per_user_limit: Per-customer limit
- Unique (voucher_id, user_id) partial index WHERE status='ACTIVE'
- Prevents duplicate active claims per user

### Index Coverage ✓

All indexes from docs/03-database/03-indexing-and-consistency.md implemented:

- idx_bookings_booking_code (unique)
- idx_bookings_idempotency_key (unique, partial)
- idx_bookings_user_created_at
- idx_bookings_status_created_at
- idx_ticket_inventory_category_id (unique)
- idx_vouchers_code (unique)
- idx_vouchers_active_window
- idx_voucher_usages_voucher_user_active (unique, partial)

### Transaction Scope ✓

Entities support transactional booking creation:

- Booking + BookingItems created atomically
- TicketInventory locked FOR UPDATE during reservation
- VoucherUsage created in same transaction
- BookingStatusHistory written for audit trail

### Audit Trail ✓

- BookingStatusHistory: from_status, to_status, reason, changed_by_type, changed_by_id
- createdAt/updatedAt on all entities for timing
- Allows reconstruction of booking lifecycle per domain rules

## Scope Compliance

NOT included (correctly):

- Seat maps (category-level inventory only)
- Refund states
- Multiple payment gateway states
- Event sourcing
- External audit systems beyond history table

## Ready for Synchronization

TypeORM will:

1. Auto-discover all .entity.ts files via database.config.ts pattern
2. Register entities in DataSource
3. Support synchronize:true in dev, migrations in prod
4. Enforce FK constraints and CHECK constraints at database level

No additional configuration needed unless services need custom repositories.
