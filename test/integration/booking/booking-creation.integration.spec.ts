import { BookingStatus } from 'src/modules/booking/entities';
import { PaymentSessionStatus } from 'src/modules/payment/entities';
import { VoucherUsageStatus } from 'src/modules/voucher/entities';
import { ErrorCode } from 'src/common/exceptions/error-code.enum';
import { createBookingIntegrationHarness } from './helpers/booking-integration-harness';

describe('Booking creation integration', () => {
  let harness: Awaited<ReturnType<typeof createBookingIntegrationHarness>>;

  beforeAll(async () => {
    harness = await createBookingIntegrationHarness();
    await harness.resetDatabase();
  });

  afterEach(async () => {
    if (harness) {
      await harness.resetDatabase();
    }
  });

  afterAll(async () => {
    if (harness) {
      await harness.close();
    }
  });

  it('creates booking, items, inventory reservation, voucher usage, payment session, and status history', async () => {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });
    const { voucher } = await harness.createVoucherCampaign({
      discountValue: '25.00',
      usageQuota: 5,
      perUserLimit: 1,
    });

    const booking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: 2,
        voucherCode: voucher.code,
      },
      { id: customer.id },
      ' idem-create-1 ',
    );

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: booking.bookingCode },
      relations: [
        'items',
        'items.ticketCategory',
        'voucherUsages',
        'voucherUsages.voucher',
        'paymentSession',
      ],
    });

    const persistedInventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });

    const statusHistory = await harness.historyRepo.find({
      where: { booking: { id: persistedBooking.id } },
      order: { createdAt: 'ASC' },
    });

    const bookingItems = await harness.bookingItemRepo.find({
      where: { booking: { id: persistedBooking.id } },
      relations: ['ticketCategory'],
      order: { id: 'ASC' },
    });

    const voucherUsage = await harness.voucherUsageRepo.findOneOrFail({
      where: { booking: { id: persistedBooking.id } },
      relations: ['voucher', 'user', 'booking'],
    });

    const paymentSession = await harness.paymentSessionRepo.findOneOrFail({
      where: { booking: { id: persistedBooking.id } },
      relations: ['booking'],
    });

    expect(persistedBooking.status).toBe(BookingStatus.PENDING_PAYMENT);
    expect(persistedBooking.idempotencyKey).toBe('idem-create-1');
    expect(persistedBooking.reservedAt).toBeInstanceOf(Date);
    expect(persistedBooking.paymentDeadlineAt).toBeInstanceOf(Date);
    expect(persistedBooking.items).toHaveLength(1);
    expect(persistedBooking.voucherUsages).toHaveLength(1);
    expect(persistedBooking.paymentSession?.status).toBe(
      PaymentSessionStatus.PENDING,
    );
    expect(persistedBooking.subtotalAmount).toBe('200.00');
    expect(persistedBooking.discountAmount).toBe('25.00');
    expect(persistedBooking.totalAmount).toBe('175.00');

    expect(bookingItems).toHaveLength(1);
    expect(bookingItems[0].quantity).toBe(2);
    expect(bookingItems[0].unitPrice).toBe('100.00');
    expect(bookingItems[0].lineTotal).toBe('200.00');

    expect(persistedInventory.totalQuantity).toBe(5);
    expect(persistedInventory.availableQuantity).toBe(3);
    expect(persistedInventory.reservedQuantity).toBe(2);
    expect(persistedInventory.soldQuantity).toBe(0);

    expect(voucherUsage.status).toBe(VoucherUsageStatus.ACTIVE);
    expect(voucherUsage.reservedAt).toBeInstanceOf(Date);
    expect(voucherUsage.usedAt).toBeNull();
    expect(voucherUsage.releasedAt).toBeNull();
    expect(voucherUsage.voucher.code).toBe(voucher.code);

    expect(paymentSession.status).toBe(PaymentSessionStatus.PENDING);
    expect(paymentSession.startedAt).toBeInstanceOf(Date);
    expect(paymentSession.completedAt).toBeNull();

    expect(statusHistory).toHaveLength(1);
    expect(statusHistory[0]).toMatchObject({
      fromStatus: BookingStatus.RECEIVED,
      toStatus: BookingStatus.PENDING_PAYMENT,
    });
  });

  it('rolls back the full transaction when inventory is insufficient', async () => {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 1,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 1,
      },
    });
    const { voucher } = await harness.createVoucherCampaign({
      usageQuota: 5,
      perUserLimit: 1,
    });

    await expect(
      harness.bookingService.createBooking(
        {
          concertId: fixture.concert.id,
          ticketCategoryId: fixture.category.id,
          quantity: 2,
          voucherCode: voucher.code,
        },
        { id: customer.id },
        'idem-insufficient',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.INSUFFICIENT_INVENTORY });

    const bookings = await harness.bookingRepo.find();
    const bookingItems = await harness.bookingItemRepo.find();
    const histories = await harness.historyRepo.find();
    const voucherUsages = await harness.voucherUsageRepo.find();
    const paymentSessions = await harness.paymentSessionRepo.find();
    const inventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });

    expect(bookings).toHaveLength(0);
    expect(bookingItems).toHaveLength(0);
    expect(histories).toHaveLength(0);
    expect(voucherUsages).toHaveLength(0);
    expect(paymentSessions).toHaveLength(0);
    expect(inventory.availableQuantity).toBe(1);
    expect(inventory.reservedQuantity).toBe(0);
    expect(inventory.soldQuantity).toBe(0);
  });

  it('rolls back the transaction when the voucher is invalid or expired', async () => {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });
    const { voucher } = await harness.createVoucherCampaign({
      startsAt: new Date('2026-03-01T00:00:00.000Z'),
      endsAt: new Date('2026-04-01T00:00:00.000Z'),
    });

    await expect(
      harness.bookingService.createBooking(
        {
          concertId: fixture.concert.id,
          ticketCategoryId: fixture.category.id,
          quantity: 1,
          voucherCode: voucher.code,
        },
        { id: customer.id },
        'idem-expired-voucher',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_VOUCHER });

    const bookings = await harness.bookingRepo.find();
    const bookingItems = await harness.bookingItemRepo.find();
    const voucherUsages = await harness.voucherUsageRepo.find();
    const inventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });

    expect(bookings).toHaveLength(0);
    expect(bookingItems).toHaveLength(0);
    expect(voucherUsages).toHaveLength(0);
    expect(inventory.availableQuantity).toBe(5);
    expect(inventory.reservedQuantity).toBe(0);
    expect(inventory.soldQuantity).toBe(0);
  });

  it('returns the same booking for repeated idempotent requests', async () => {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });

    const firstBooking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: 1,
      },
      { id: customer.id },
      'idem-repeat-1',
    );

    const secondBooking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: 1,
      },
      { id: customer.id },
      'idem-repeat-1',
    );

    const bookings = await harness.bookingRepo.find();
    const bookingItems = await harness.bookingItemRepo.find();

    expect(secondBooking.bookingCode).toBe(firstBooking.bookingCode);
    expect(bookings).toHaveLength(1);
    expect(bookingItems).toHaveLength(1);
  });
});
