export const BOOKING_STATUSES = {
  RECEIVED: 'RECEIVED',
  PENDING_PAYMENT: 'PENDING_PAYMENT',
  PAID: 'PAID',
  CANCELLED: 'CANCELLED',
} as const;

export type BookingStatus =
  (typeof BOOKING_STATUSES)[keyof typeof BOOKING_STATUSES];

export const PAYMENT_STATUSES = {
  PENDING: 'PENDING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  TIMED_OUT: 'TIMED_OUT',
} as const;

export type PaymentStatus =
  (typeof PAYMENT_STATUSES)[keyof typeof PAYMENT_STATUSES];

export const VOUCHER_STATUSES = {
  ACTIVE: 'ACTIVE',
  USED: 'USED',
  RELEASED: 'RELEASED',
} as const;

export type VoucherStatus =
  (typeof VOUCHER_STATUSES)[keyof typeof VOUCHER_STATUSES];
