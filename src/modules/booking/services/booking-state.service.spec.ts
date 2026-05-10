import { Test } from '@nestjs/testing';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../entities/booking-status.enum';
import { BookingStateService } from './booking-state.service';

const createBooking = (
  status: BookingStatus,
  overrides?: Partial<Booking>,
): Booking =>
  ({
    status,
    reservedAt: null,
    paymentDeadlineAt: null,
    paidAt: null,
    cancelledAt: null,
    cancelReason: null,
    ...overrides,
  }) as Booking;

describe('BookingStateService', () => {
  let service: BookingStateService;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [BookingStateService],
    }).compile();

    service = moduleRef.get(BookingStateService);
  });

  it('should allow RECEIVED to transition to PENDING_PAYMENT', () => {
    expect(() =>
      service.validateTransition(
        BookingStatus.RECEIVED,
        BookingStatus.PENDING_PAYMENT,
      ),
    ).not.toThrow();
  });

  it('should allow PENDING_PAYMENT to transition to PAID or CANCELLED', () => {
    expect(
      service.getAllowedTransitions(BookingStatus.PENDING_PAYMENT),
    ).toEqual([BookingStatus.PAID, BookingStatus.CANCELLED]);
  });

  it('should reject final-state transitions that are not allowed', () => {
    expect(() =>
      service.validateTransition(
        BookingStatus.PAID,
        BookingStatus.PENDING_PAYMENT,
      ),
    ).toThrow(ApplicationException);
    expect(() =>
      service.validateTransition(BookingStatus.CANCELLED, BookingStatus.PAID),
    ).toThrow(ApplicationException);
  });

  it('should treat PAID and CANCELLED as final states', () => {
    expect(service.isFinal(BookingStatus.PAID)).toBe(true);
    expect(service.isFinal(BookingStatus.CANCELLED)).toBe(true);
    expect(service.isMutable(BookingStatus.PAID)).toBe(false);
    expect(service.isMutable(BookingStatus.CANCELLED)).toBe(false);
  });

  it('should mutate booking into pending payment, paid, and cancelled states', () => {
    const pendingBooking = createBooking(BookingStatus.RECEIVED);
    const reservedAt = new Date('2026-01-01T10:00:00.000Z');
    const paymentDeadlineAt = new Date('2026-01-01T10:15:00.000Z');

    service.transitionToPendingPayment(
      pendingBooking,
      reservedAt,
      paymentDeadlineAt,
    );

    expect(pendingBooking.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(pendingBooking.reservedAt).toBe(reservedAt);
    expect(pendingBooking.paymentDeadlineAt).toBe(paymentDeadlineAt);

    const paidBooking = createBooking(BookingStatus.PENDING_PAYMENT, {
      reservedAt,
      paymentDeadlineAt,
    });

    service.transitionToPaid(paidBooking, new Date('2026-01-01T10:05:00.000Z'));

    expect(paidBooking.status).toBe(BookingStatus.PAID);
    expect(paidBooking.paidAt).toBeInstanceOf(Date);
    expect(paidBooking.cancelledAt).toBeNull();

    const cancelledBooking = createBooking(BookingStatus.PENDING_PAYMENT, {
      reservedAt,
      paymentDeadlineAt,
    });
    service.transitionToCancelled(
      cancelledBooking,
      new Date('2026-01-01T10:20:00.000Z'),
      'manual override',
    );

    expect(cancelledBooking.status).toBe(BookingStatus.CANCELLED);
    expect(cancelledBooking.cancelReason).toBe('manual override');
    expect(cancelledBooking.paymentDeadlineAt).toBeNull();
  });

  it('should expose transition metadata for inventory and voucher side effects', () => {
    const metadata = service.getTransitionMetadata(
      BookingStatus.PENDING_PAYMENT,
      BookingStatus.CANCELLED,
    );

    expect(metadata).toMatchObject({
      fromStatus: BookingStatus.PENDING_PAYMENT,
      toStatus: BookingStatus.CANCELLED,
      restoresInventory: true,
      releasesVoucher: true,
      consumesInventory: false,
      consumesVoucher: false,
    });
  });
});
