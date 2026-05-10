import {
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from 'src/modules/booking/entities';
import { PaymentSessionStatus } from 'src/modules/payment/entities';
import { VoucherUsageStatus } from 'src/modules/voucher/entities';
import { createBookingIntegrationHarness } from './helpers/booking-integration-harness';

describe('Booking expiration integration', () => {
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

  it('cancels an overdue pending booking and stays idempotent on repeated runs', async () => {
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
      usageQuota: 5,
      perUserLimit: 1,
    });

    const booking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: 1,
        voucherCode: voucher.code,
      },
      { id: customer.id },
      'expiration-idem-1',
    );

    await harness.bookingRepo.save({
      ...booking,
      paymentDeadlineAt: new Date('2026-05-01T00:00:00.000Z'),
    });

    const firstResult = await harness.bookingService.processExpiration(
      booking.bookingCode,
    );
    const secondResult = await harness.bookingService.processExpiration(
      booking.bookingCode,
    );

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: booking.bookingCode },
      relations: ['voucherUsages', 'paymentSession'],
    });
    const persistedInventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });
    const voucherUsage = await harness.voucherUsageRepo.findOneOrFail({
      where: { booking: { id: persistedBooking.id } },
      relations: ['voucher', 'booking'],
    });
    const paymentSession = await harness.paymentSessionRepo.findOneOrFail({
      where: { booking: { id: persistedBooking.id } },
      relations: ['booking'],
    });
    const statusHistory = await harness.historyRepo.find({
      where: { booking: { id: persistedBooking.id } },
      order: { createdAt: 'ASC' },
    });

    expect(firstResult?.bookingCode).toBe(booking.bookingCode);
    expect(secondResult?.bookingCode).toBe(booking.bookingCode);
    expect(persistedBooking.status).toBe(BookingStatus.CANCELLED);
    expect(persistedBooking.cancelledAt).toBeInstanceOf(Date);
    expect(persistedInventory.availableQuantity).toBe(5);
    expect(persistedInventory.reservedQuantity).toBe(0);
    expect(persistedInventory.soldQuantity).toBe(0);
    expect(voucherUsage.status).toBe(VoucherUsageStatus.RELEASED);
    expect(voucherUsage.releaseReason).toBe('Reservation expired');
    expect(paymentSession.status).toBe(PaymentSessionStatus.EXPIRED);
    expect(statusHistory).toHaveLength(2);
    expect(statusHistory[1]).toMatchObject({
      fromStatus: BookingStatus.PENDING_PAYMENT,
      toStatus: BookingStatus.CANCELLED,
      changedByType: BookingStatusHistoryChangedByType.SYSTEM,
    });
  });

  it('ignores already paid bookings during expiration processing', async () => {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });

    const booking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: 1,
      },
      { id: customer.id },
      'expiration-paid-1',
    );

    await harness.bookingService.completePayment(
      booking.bookingCode,
      customer.id,
    );
    const paidResult = await harness.bookingService.processExpiration(
      booking.bookingCode,
    );

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: booking.bookingCode },
      relations: ['paymentSession'],
    });
    const persistedInventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });
    const statusHistory = await harness.historyRepo.find({
      where: { booking: { id: persistedBooking.id } },
    });

    expect(paidResult?.bookingCode).toBe(booking.bookingCode);
    expect(persistedBooking.status).toBe(BookingStatus.PAID);
    expect(persistedInventory.soldQuantity).toBe(1);
    expect(persistedInventory.reservedQuantity).toBe(0);
    expect(persistedInventory.availableQuantity).toBe(4);
    expect(statusHistory).toHaveLength(2);
  });
});
