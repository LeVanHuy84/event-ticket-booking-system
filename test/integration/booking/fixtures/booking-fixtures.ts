import { UserRole } from 'src/common/enums/user-role.enum';
import { BookingStatus } from 'src/modules/booking/entities';
import { ConcertSaleStatus } from 'src/modules/concert/entities';
import { VoucherDiscountType } from 'src/modules/voucher/entities';
import {
  Concert,
  TicketCategory,
  TicketInventory,
} from 'src/modules/concert/entities';
import { User } from 'src/modules/auth/entities/user.entity';
import { Voucher } from 'src/modules/voucher/entities';

let sequence = 0;

function nextToken(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}`;
}

export function buildUserFixture(overrides: Partial<User> = {}): Partial<User> {
  return {
    email: `${nextToken('customer')}@test.local`,
    passwordHash: 'password-hash',
    displayName: 'Integration Customer',
    role: UserRole.CUSTOMER,
    isActive: true,
    ...overrides,
  };
}

export function buildConcertFixture(
  overrides: Partial<Concert> = {},
): Partial<Concert> {
  return {
    title: `Concert ${nextToken('concert')}`,
    description: 'Integration test concert',
    eventDate: new Date('2026-08-01T19:00:00.000Z'),
    venueName: 'Central Arena',
    saleStatus: ConcertSaleStatus.PUBLISHED,
    ...overrides,
  };
}

export function buildTicketCategoryFixture(
  concert: Concert,
  overrides: Partial<TicketCategory> = {},
): Partial<TicketCategory> {
  return {
    concert,
    name: 'General Admission',
    price: '100.00',
    currency: 'VND',
    sortOrder: 0,
    isActive: true,
    ...overrides,
  };
}

export function buildTicketInventoryFixture(
  ticketCategory: TicketCategory,
  overrides: Partial<TicketInventory> = {},
): Partial<TicketInventory> {
  const totalQuantity = overrides.totalQuantity ?? 10;

  return {
    ticketCategory,
    totalQuantity,
    reservedQuantity: overrides.reservedQuantity ?? 0,
    soldQuantity: overrides.soldQuantity ?? 0,
    availableQuantity:
      overrides.availableQuantity ??
      totalQuantity -
        (overrides.reservedQuantity ?? 0) -
        (overrides.soldQuantity ?? 0),
    publishedAt: overrides.publishedAt ?? new Date('2026-05-01T00:00:00.000Z'),
    ...overrides,
  };
}

export function buildVoucherFixture(
  overrides: Partial<Voucher> = {},
): Partial<Voucher> {
  return {
    code: `WELCOME-${nextToken('voucher')}`.toUpperCase(),
    description: 'Integration test voucher',
    discountType: VoucherDiscountType.FIXED_AMOUNT,
    discountValue: '25.00',
    usageQuota: 10,
    perUserLimit: 1,
    startsAt: new Date('2026-05-01T00:00:00.000Z'),
    endsAt: new Date('2026-12-31T23:59:59.000Z'),
    isActive: true,
    ...overrides,
  };
}

export function buildPastDuePaymentDeadline(): Date {
  return new Date('2026-05-01T00:00:00.000Z');
}

export function buildFuturePaymentDeadline(): Date {
  return new Date('2026-06-01T00:00:00.000Z');
}

export function buildPendingBookingStatus(): BookingStatus {
  return BookingStatus.PENDING_PAYMENT;
}
