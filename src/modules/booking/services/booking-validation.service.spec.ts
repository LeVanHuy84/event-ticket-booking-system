import { Test } from '@nestjs/testing';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../entities/booking-status.enum';
import { BookingValidationService } from './booking-validation.service';

const createBooking = (
  status: BookingStatus,
  overrides: Partial<Booking> = {},
): Booking =>
  ({
    status,
    paymentDeadlineAt: null,
    user: { id: 1 },
    items: [{ id: 1 }],
    ...overrides,
  }) as Booking;

describe('BookingValidationService', () => {
  let service: BookingValidationService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [BookingValidationService],
    }).compile();

    service = moduleRef.get(BookingValidationService);
  });

  it('should reject empty booking codes', () => {
    expect(() => service.validateBookingCode('')).toThrow(ApplicationException);
    expect(() => service.validateBookingCode('   ')).toThrow(
      ApplicationException,
    );
  });

  it('should validate positive booking quantities only', () => {
    expect(() => service.validateQuantity(1)).not.toThrow();
    expect(() => service.validateQuantity(0)).toThrow(ApplicationException);
    expect(() => service.validateQuantity(-1)).toThrow(ApplicationException);
    expect(() => service.validateQuantity(1.2)).toThrow(ApplicationException);
  });

  it('should validate a pending payment booking before payment completion', () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT, {
      paymentDeadlineAt: new Date(Date.now() + 60_000),
    });

    expect(() => service.validatePendingPaymentBooking(booking)).not.toThrow();
  });

  it('should reject expired or non-pending bookings for payment completion', () => {
    const expiredBooking = createBooking(BookingStatus.PENDING_PAYMENT, {
      paymentDeadlineAt: new Date(Date.now() - 60_000),
    });
    const paidBooking = createBooking(BookingStatus.PAID);

    expect(() => service.validatePendingPaymentBooking(expiredBooking)).toThrow(
      ApplicationException,
    );
    expect(() => service.validatePendingPaymentBooking(paidBooking)).toThrow(
      ApplicationException,
    );
  });

  it('should reject paid bookings from the normal cancellation flow', () => {
    expect(() =>
      service.validateCancellableBooking(createBooking(BookingStatus.PAID)),
    ).toThrow(ApplicationException);
  });

  it('should validate booking ownership against the current user', () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT, {
      user: {
        id: 42,
        email: 'user@example.com',
        passwordHash: 'hash',
        displayName: 'Test User',
        role: 'customer' as any,
        isActive: true,
        bookings: [],
        voucherUsages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    expect(() => service.validateOwnership(booking, 42)).not.toThrow();
    expect(() => service.validateOwnership(booking, 7)).toThrow(
      ApplicationException,
    );
  });

  it('should reject missing bookings', () => {
    expect(() => service.validateBookingExists(null)).toThrow(
      ApplicationException,
    );
  });
});
