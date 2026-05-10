import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { BookingRepository } from '../repositories';
import {
  Booking,
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from '../entities';
import { BookingValidationService } from './booking-validation.service';
import { BookingStateService } from './booking-state.service';
import { BookingCreationService } from './booking-creation.service';
import { BookingInfrastructureService } from './booking-infrastructure.service';
import { CreateBookingDto } from '../dto';
import { PaymentSessionStatus } from '../../payment/entities';
import { VoucherUsageStatus } from '../../voucher/entities';

const createBooking = (overrides: Partial<Booking> = {}): Booking =>
  ({
    id: 1,
    bookingCode: 'BK-20260101-ABC123',
    status: BookingStatus.PENDING_PAYMENT,
    user: { id: 42 },
    concert: { id: 7 },
    subtotalAmount: '200.00',
    discountAmount: '50.00',
    totalAmount: '150.00',
    reservedAt: new Date('2026-01-01T10:00:00.000Z'),
    paymentDeadlineAt: new Date('2026-01-01T10:15:00.000Z'),
    cancelledAt: null,
    paidAt: null,
    voucherUsages: [],
    paymentSession: null,
    items: [],
    ...overrides,
  }) as Booking;

describe('BookingCreationService', () => {
  let service: BookingCreationService;

  const manager = {} as EntityManager;
  const dataSource = {
    transaction: jest.fn(
      async (callback: (manager: EntityManager) => Promise<unknown>) =>
        callback(manager),
    ),
  } as unknown as DataSource;

  const bookingRepository = {
    findBookingByIdempotencyKey: jest.fn(),
    findInventoryForBooking: jest.fn(),
    findVoucherByCodeForUpdate: jest.fn(),
    countVoucherUsagesForQuota: jest.fn(),
    countVoucherUsagesForUser: jest.fn(),
    reserveInventory: jest.fn(),
    createBooking: jest.fn(),
    createBookingItems: jest.fn(),
    createVoucherUsage: jest.fn(),
    saveBooking: jest.fn(),
    createStatusHistory: jest.fn(),
    createPaymentSession: jest.fn(),
    findBookingCustomerDetailByCode: jest.fn(),
  } as unknown as jest.Mocked<BookingRepository>;

  const infrastructureService = {
    getCachedBookingCode: jest.fn(),
    cacheIdempotencyResult: jest.fn(),
    scheduleExpirationJob: jest.fn(),
    isUniqueViolation: jest.fn(),
    getReservationTimeoutMinutes: jest.fn().mockReturnValue(15),
  } as unknown as jest.Mocked<BookingInfrastructureService>;

  const configService = {
    get: jest.fn(),
  } as unknown as ConfigService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingCreationService,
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
          provide: BookingInfrastructureService,
          useValue: infrastructureService,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = moduleRef.get(BookingCreationService);

    (bookingRepository.findInventoryForBooking as jest.Mock).mockResolvedValue({
      availableQuantity: 5,
      reservedQuantity: 0,
      soldQuantity: 0,
      ticketCategory: {
        id: 11,
        price: '100.00',
        isActive: true,
        concert: { id: 7, saleStatus: 'PUBLISHED' },
      },
    });
    (
      bookingRepository.findVoucherByCodeForUpdate as jest.Mock
    ).mockResolvedValue({
      id: 21,
      code: 'WELCOME50',
      isActive: true,
      startsAt: new Date('2025-01-01T00:00:00.000Z'),
      endsAt: new Date('2027-01-01T00:00:00.000Z'),
      usageQuota: 10,
      perUserLimit: 1,
      discountValue: '50.00',
    });
    (
      bookingRepository.countVoucherUsagesForQuota as jest.Mock
    ).mockResolvedValue(0);
    (
      bookingRepository.countVoucherUsagesForUser as jest.Mock
    ).mockResolvedValue(0);
    (bookingRepository.reserveInventory as jest.Mock).mockImplementation(
      async (_manager, inventory, quantity) => {
        inventory.availableQuantity -= quantity;
        inventory.reservedQuantity += quantity;
        return inventory;
      },
    );
    (bookingRepository.createBooking as jest.Mock).mockImplementation(
      async (_manager, payload) =>
        createBooking({
          bookingCode: payload.bookingCode,
          user: payload.user,
          concert: payload.concert,
          status: payload.status,
          idempotencyKey: payload.idempotencyKey,
          subtotalAmount: payload.subtotalAmount,
          discountAmount: payload.discountAmount,
          totalAmount: payload.totalAmount,
        }),
    );
    (bookingRepository.createBookingItems as jest.Mock).mockResolvedValue(
      [] as never,
    );
    (bookingRepository.createVoucherUsage as jest.Mock).mockResolvedValue({
      status: VoucherUsageStatus.ACTIVE,
    } as never);
    (bookingRepository.saveBooking as jest.Mock).mockImplementation(
      async (_manager, booking) => booking,
    );
    (bookingRepository.createStatusHistory as jest.Mock).mockResolvedValue(
      {} as never,
    );
    (bookingRepository.createPaymentSession as jest.Mock).mockResolvedValue({
      status: PaymentSessionStatus.PENDING,
    } as never);
    (
      bookingRepository.findBookingCustomerDetailByCode as jest.Mock
    ).mockImplementation(async (bookingCode) =>
      createBooking({
        bookingCode,
      }),
    );
    (
      bookingRepository.findBookingByIdempotencyKey as jest.Mock
    ).mockResolvedValue(null);
    (infrastructureService.getCachedBookingCode as jest.Mock).mockResolvedValue(
      null,
    );
    (infrastructureService.isUniqueViolation as jest.Mock).mockReturnValue(
      false,
    );
  });

  it('should create a booking, reserve inventory, reserve voucher usage, and schedule expiration', async () => {
    const dto: CreateBookingDto = {
      concertId: 7,
      ticketCategoryId: 11,
      quantity: 2,
      voucherCode: 'WELCOME50',
    };

    const booking = await service.createBooking(dto, { id: 42 }, '  idem-1  ');

    expect(bookingRepository.reserveInventory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        availableQuantity: 3,
        reservedQuantity: 2,
      }),
      2,
    );
    expect(bookingRepository.createBooking).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        status: BookingStatus.RECEIVED,
        idempotencyKey: 'idem-1',
        subtotalAmount: '200.00',
        discountAmount: '50.00',
        totalAmount: '150.00',
      }),
    );
    expect(bookingRepository.createVoucherUsage).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        status: VoucherUsageStatus.ACTIVE,
      }),
    );
    expect(bookingRepository.createStatusHistory).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        fromStatus: BookingStatus.RECEIVED,
        toStatus: BookingStatus.PENDING_PAYMENT,
        changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
        changedById: 42,
      }),
    );
    expect(bookingRepository.createPaymentSession).toHaveBeenCalledWith(
      manager,
      expect.objectContaining({
        status: PaymentSessionStatus.PENDING,
      }),
    );
    expect(infrastructureService.cacheIdempotencyResult).toHaveBeenCalledWith(
      'idem-1',
      booking.bookingCode,
    );
    expect(infrastructureService.scheduleExpirationJob).toHaveBeenCalledWith(
      booking.bookingCode,
      booking.paymentDeadlineAt,
    );
    expect(booking.status).toBe(BookingStatus.PENDING_PAYMENT);
  });

  it('should return a cached booking immediately for repeated idempotent requests', async () => {
    (infrastructureService.getCachedBookingCode as jest.Mock).mockResolvedValue(
      'BK-CACHED',
    );
    (
      bookingRepository.findBookingCustomerDetailByCode as jest.Mock
    ).mockResolvedValue(createBooking({ bookingCode: 'BK-CACHED' }));

    const booking = await service.createBooking(
      {
        concertId: 7,
        ticketCategoryId: 11,
        quantity: 1,
      },
      { id: 42 },
      'idem-duplicate',
    );

    expect(booking.bookingCode).toBe('BK-CACHED');
    expect(dataSource.transaction).not.toHaveBeenCalled();
    expect(
      bookingRepository.findBookingCustomerDetailByCode,
    ).toHaveBeenCalledWith('BK-CACHED');
  });

  it('should return the existing booking when a duplicate idempotency key hits a unique constraint', async () => {
    const duplicateError = new QueryFailedError('insert', [], {
      code: '23505',
    } as never);
    (dataSource.transaction as jest.Mock).mockImplementationOnce(async () => {
      throw duplicateError;
    });
    (infrastructureService.isUniqueViolation as jest.Mock).mockReturnValue(
      true,
    );
    (
      bookingRepository.findBookingByIdempotencyKey as jest.Mock
    ).mockResolvedValueOnce({
      bookingCode: 'BK-DUP-1',
    });
    (
      bookingRepository.findBookingCustomerDetailByCode as jest.Mock
    ).mockResolvedValueOnce(createBooking({ bookingCode: 'BK-DUP-1' }));

    const booking = await service.createBooking(
      {
        concertId: 7,
        ticketCategoryId: 11,
        quantity: 1,
      },
      { id: 42 },
      'idem-duplicate',
    );

    expect(booking.bookingCode).toBe('BK-DUP-1');
    expect(bookingRepository.findBookingByIdempotencyKey).toHaveBeenCalledWith(
      'idem-duplicate',
    );
    expect(
      bookingRepository.findBookingCustomerDetailByCode,
    ).toHaveBeenCalledWith('BK-DUP-1');
  });

  it('should reject bookings when inventory is insufficient', async () => {
    (
      bookingRepository.findInventoryForBooking as jest.Mock
    ).mockResolvedValueOnce({
      availableQuantity: 1,
      reservedQuantity: 0,
      soldQuantity: 0,
      ticketCategory: {
        id: 11,
        price: '100.00',
        isActive: true,
        concert: { id: 7, saleStatus: 'PUBLISHED' },
      },
    });

    await expect(
      service.createBooking(
        {
          concertId: 7,
          ticketCategoryId: 11,
          quantity: 2,
        },
        { id: 42 },
        'idem-insufficient',
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'INSUFFICIENT_INVENTORY',
      },
    });
    expect(bookingRepository.createBooking).not.toHaveBeenCalled();
  });

  it('should reject expired vouchers before booking creation commits', async () => {
    (
      bookingRepository.findVoucherByCodeForUpdate as jest.Mock
    ).mockResolvedValueOnce({
      id: 21,
      code: 'WELCOME50',
      isActive: false,
      startsAt: new Date('2025-01-01T00:00:00.000Z'),
      endsAt: new Date('2025-01-02T00:00:00.000Z'),
      usageQuota: 10,
      perUserLimit: 1,
      discountValue: '50.00',
    });

    await expect(
      service.createBooking(
        {
          concertId: 7,
          ticketCategoryId: 11,
          quantity: 1,
          voucherCode: 'WELCOME50',
        },
        { id: 42 },
        'idem-expired-voucher',
      ),
    ).rejects.toMatchObject({
      response: {
        code: 'INVALID_VOUCHER',
      },
    });
    expect(bookingRepository.createBooking).not.toHaveBeenCalled();
  });

  it('should propagate dependency failures without caching or scheduling side effects', async () => {
    (bookingRepository.reserveInventory as jest.Mock).mockRejectedValueOnce(
      new ApplicationException(
        {
          code: 'INSUFFICIENT_INVENTORY',
          message: 'Not enough inventory available',
        },
        409,
      ),
    );

    await expect(
      service.createBooking(
        {
          concertId: 7,
          ticketCategoryId: 11,
          quantity: 4,
        },
        { id: 42 },
        'idem-failure',
      ),
    ).rejects.toThrow(ApplicationException);
    expect(infrastructureService.cacheIdempotencyResult).not.toHaveBeenCalled();
    expect(infrastructureService.scheduleExpirationJob).not.toHaveBeenCalled();
  });
});
