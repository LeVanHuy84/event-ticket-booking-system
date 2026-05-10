import { Test } from '@nestjs/testing';
import { DataSource, EntityManager } from 'typeorm';
import { BookingRepository } from '../repositories';
import {
  Booking,
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from '../entities';
import { BookingValidationService } from './booking-validation.service';
import { BookingStateService } from './booking-state.service';
import { BookingSideEffectService } from './booking-side-effect.service';
import { BookingTransitionService } from './booking-transition.service';
import { UpdateBookingStatusDto } from '../dto';

const createBooking = (
  status: BookingStatus,
  overrides: Partial<Booking> = {},
): Booking =>
  ({
    id: 1,
    bookingCode: 'BK-20260101-ABC123',
    status,
    user: { id: 42 },
    paymentDeadlineAt: new Date(Date.now() + 60_000),
    reservedAt: new Date(Date.now() - 60_000),
    cancelledAt: null,
    paidAt: null,
    items: [{ id: 1, ticketCategory: { id: 11 }, quantity: 2 }],
    voucherUsages: [],
    paymentSession: null,
    ...overrides,
  }) as Booking;

describe('BookingTransitionService', () => {
  let service: BookingTransitionService;

  const manager = {} as EntityManager;
  const dataSource = {
    transaction: jest.fn(
      async (callback: (manager: EntityManager) => Promise<unknown>) =>
        callback(manager),
    ),
  } as unknown as DataSource;

  const bookingRepository = {
    findBookingForUpdate: jest.fn(),
    saveBooking: jest.fn(),
    createStatusHistory: jest.fn(),
    findBookingCustomerDetailByCode: jest.fn(),
    findBookingOperatorDetailByCode: jest.fn(),
  } as unknown as jest.Mocked<BookingRepository>;

  const stateService = new BookingStateService();
  const sideEffectService = {
    consumeReservedInventory: jest.fn(),
    consumeVoucherUsage: jest.fn(),
    completePaymentSessionIfPresent: jest.fn(),
    restoreReservedInventoryIfNeeded: jest.fn(),
    releaseVoucherIfNeeded: jest.fn(),
    expirePaymentSessionIfPresent: jest.fn(),
  } as unknown as jest.Mocked<BookingSideEffectService>;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingTransitionService,
        BookingValidationService,
        BookingStateService,
        {
          provide: DataSource,
          useValue: dataSource,
        },
        {
          provide: BookingRepository,
          useValue: bookingRepository,
        },
        {
          provide: BookingSideEffectService,
          useValue: sideEffectService,
        },
      ],
    }).compile();

    service = moduleRef.get(BookingTransitionService);

    (bookingRepository.saveBooking as jest.Mock).mockImplementation(
      async (_manager, booking) => booking,
    );
    (
      bookingRepository.findBookingCustomerDetailByCode as jest.Mock
    ).mockImplementation(async (bookingCode) =>
      createBooking(BookingStatus.PENDING_PAYMENT, {
        bookingCode,
      }),
    );
    (
      bookingRepository.findBookingOperatorDetailByCode as jest.Mock
    ).mockImplementation(async (bookingCode) =>
      createBooking(BookingStatus.PENDING_PAYMENT, {
        bookingCode,
      }),
    );
    (bookingRepository.createStatusHistory as jest.Mock).mockResolvedValue(
      {} as never,
    );
  });

  it('should complete payment for a pending booking and record the transition', async () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT);
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const result = await service.completePayment(booking.bookingCode, 42);

    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(sideEffectService.consumeReservedInventory).toHaveBeenCalledWith(
      manager,
      booking,
    );
    expect(sideEffectService.consumeVoucherUsage).toHaveBeenCalledWith(
      manager,
      booking,
      expect.any(Date),
    );
    expect(
      sideEffectService.completePaymentSessionIfPresent,
    ).toHaveBeenCalledWith(manager, booking, expect.any(Date));
    expect(booking.status).toBe(BookingStatus.PAID);
    expect(bookingRepository.saveBooking).toHaveBeenCalledWith(
      manager,
      booking,
    );
    expect(bookingRepository.createStatusHistory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        booking,
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.PAID,
        changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
        changedById: 42,
      }),
    );
    expect(result.bookingCode).toBe(booking.bookingCode);
  });

  it('should reject payment completion for a booking that is already final', async () => {
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      createBooking(BookingStatus.PAID),
    );

    await expect(
      service.completePayment('BK-20260101-ABC123', 42),
    ).rejects.toThrow('Only pending bookings can be marked as paid');
    expect(sideEffectService.consumeReservedInventory).not.toHaveBeenCalled();
  });

  it('should cancel a pending booking and restore reserved inventory', async () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT);
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const result = await service.cancelBooking(booking.bookingCode, 42);

    expect(
      sideEffectService.restoreReservedInventoryIfNeeded,
    ).toHaveBeenCalledWith(manager, booking);
    expect(sideEffectService.releaseVoucherIfNeeded).toHaveBeenCalledWith(
      manager,
      booking,
      expect.any(Date),
      'Cancelled by customer',
    );
    expect(
      sideEffectService.expirePaymentSessionIfPresent,
    ).toHaveBeenCalledWith(manager, booking);
    expect(booking.status).toBe(BookingStatus.CANCELLED);
    expect(bookingRepository.createStatusHistory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.CANCELLED,
        changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
        changedById: 42,
      }),
    );
    expect(result.bookingCode).toBe(booking.bookingCode);
  });

  it('should leave already cancelled bookings unchanged', async () => {
    const booking = createBooking(BookingStatus.CANCELLED);
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const result = await service.cancelBooking(booking.bookingCode, 42);

    expect(result).toBe(booking);
    expect(
      sideEffectService.restoreReservedInventoryIfNeeded,
    ).not.toHaveBeenCalled();
    expect(bookingRepository.saveBooking).not.toHaveBeenCalled();
    expect(bookingRepository.createStatusHistory).not.toHaveBeenCalled();
  });

  it('should expire overdue pending bookings and restore inventory once', async () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT, {
      paymentDeadlineAt: new Date(Date.now() - 60_000),
    });
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const result = await service.processExpiration(booking.bookingCode);

    expect(
      sideEffectService.restoreReservedInventoryIfNeeded,
    ).toHaveBeenCalledWith(manager, booking);
    expect(sideEffectService.releaseVoucherIfNeeded).toHaveBeenCalledWith(
      manager,
      booking,
      expect.any(Date),
      'Reservation expired',
    );
    expect(booking.status).toBe(BookingStatus.CANCELLED);
    expect(bookingRepository.createStatusHistory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.CANCELLED,
        changedByType: BookingStatusHistoryChangedByType.SYSTEM,
        changedById: null,
      }),
    );
    expect(result?.bookingCode).toBe(booking.bookingCode);
  });

  it('should ignore expiration for already paid bookings', async () => {
    const booking = createBooking(BookingStatus.PAID);
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const result = await service.processExpiration(booking.bookingCode);

    expect(result).toBe(booking);
    expect(
      sideEffectService.restoreReservedInventoryIfNeeded,
    ).not.toHaveBeenCalled();
    expect(bookingRepository.saveBooking).not.toHaveBeenCalled();
  });

  it('should support controlled operator updates using the same transition rules', async () => {
    const booking = createBooking(BookingStatus.PENDING_PAYMENT);
    (bookingRepository.findBookingForUpdate as jest.Mock).mockResolvedValue(
      booking,
    );

    const dto: UpdateBookingStatusDto = {
      status: BookingStatus.CANCELLED,
      reason: 'manual review',
    };

    await service.updateBookingStatusByOperator(booking.bookingCode, dto, 99);

    expect(
      sideEffectService.restoreReservedInventoryIfNeeded,
    ).toHaveBeenCalled();
    expect(bookingRepository.createStatusHistory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.CANCELLED,
        reason: 'manual review',
        changedByType: BookingStatusHistoryChangedByType.OPERATOR,
        changedById: 99,
      }),
    );
  });
});
