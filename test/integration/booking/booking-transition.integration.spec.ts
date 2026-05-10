import {
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from 'src/modules/booking/entities';
import { ErrorCode } from 'src/common/exceptions/error-code.enum';
import { PaymentSessionStatus } from 'src/modules/payment/entities';
import { VoucherUsageStatus } from 'src/modules/voucher/entities';
import { createBookingIntegrationHarness } from './helpers/booking-integration-harness';

describe('Booking transition integration', () => {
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

  async function createPendingBooking(options?: {
    quantity?: number;
    useVoucher?: boolean;
  }) {
    const customer = await harness.createCustomer();
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });

    const voucher = options?.useVoucher
      ? (
          await harness.createVoucherCampaign({
            discountValue: '25.00',
            usageQuota: 5,
            perUserLimit: 1,
          })
        ).voucher
      : null;

    const booking = await harness.bookingService.createBooking(
      {
        concertId: fixture.concert.id,
        ticketCategoryId: fixture.category.id,
        quantity: options?.quantity ?? 1,
        voucherCode: voucher?.code,
      },
      { id: customer.id },
      `transition-${Date.now()}-${Math.random()}`,
    );

    return {
      customer,
      fixture,
      voucher,
      booking,
    };
  }

  it('marks a pending booking as paid and consumes reserved resources', async () => {
    const { booking, fixture } = await createPendingBooking({
      quantity: 2,
      useVoucher: true,
    });

    const paidBooking = await harness.bookingService.completePayment(
      booking.bookingCode,
      booking.user.id,
    );

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: paidBooking.bookingCode },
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

    expect(persistedBooking.status).toBe(BookingStatus.PAID);
    expect(persistedBooking.paidAt).toBeInstanceOf(Date);
    expect(persistedBooking.cancelledAt).toBeNull();
    expect(persistedBooking.cancelReason).toBeNull();
    expect(persistedInventory.availableQuantity).toBe(3);
    expect(persistedInventory.reservedQuantity).toBe(0);
    expect(persistedInventory.soldQuantity).toBe(2);
    expect(voucherUsage.status).toBe(VoucherUsageStatus.USED);
    expect(voucherUsage.usedAt).toBeInstanceOf(Date);
    expect(voucherUsage.releasedAt).toBeNull();
    expect(paymentSession.status).toBe(PaymentSessionStatus.COMPLETED);
    expect(paymentSession.completedAt).toBeInstanceOf(Date);
    expect(statusHistory).toHaveLength(2);
    expect(statusHistory[0]).toMatchObject({
      fromStatus: BookingStatus.RECEIVED,
      toStatus: BookingStatus.PENDING_PAYMENT,
      changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
    });
    expect(statusHistory[1]).toMatchObject({
      fromStatus: BookingStatus.PENDING_PAYMENT,
      toStatus: BookingStatus.PAID,
      changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
    });
  });

  it('rejects a second payment attempt for a booking that is already paid', async () => {
    const { booking } = await createPendingBooking();

    await harness.bookingService.completePayment(
      booking.bookingCode,
      booking.user.id,
    );

    await expect(
      harness.bookingService.completePayment(
        booking.bookingCode,
        booking.user.id,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_BOOKING_STATE });

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: booking.bookingCode },
    });
    const statusHistory = await harness.historyRepo.find({
      where: { booking: { id: persistedBooking.id } },
    });

    expect(persistedBooking.status).toBe(BookingStatus.PAID);
    expect(statusHistory).toHaveLength(2);
  });

  it('cancels a pending booking and restores inventory, voucher usage, and payment session', async () => {
    const { booking, fixture } = await createPendingBooking({
      quantity: 1,
      useVoucher: true,
    });

    const cancelledBooking = await harness.bookingService.cancelBooking(
      booking.bookingCode,
      booking.user.id,
      'customer changed mind',
    );

    const persistedBooking = await harness.bookingRepo.findOneOrFail({
      where: { bookingCode: cancelledBooking.bookingCode },
      relations: [
        'voucherUsages',
        'voucherUsages.voucher',
        'paymentSession',
        'items',
      ],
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

    expect(persistedBooking.status).toBe(BookingStatus.CANCELLED);
    expect(persistedBooking.cancelledAt).toBeInstanceOf(Date);
    expect(persistedBooking.cancelReason).toBe('customer changed mind');
    expect(persistedInventory.availableQuantity).toBe(5);
    expect(persistedInventory.reservedQuantity).toBe(0);
    expect(persistedInventory.soldQuantity).toBe(0);
    expect(voucherUsage.status).toBe(VoucherUsageStatus.RELEASED);
    expect(voucherUsage.releasedAt).toBeInstanceOf(Date);
    expect(voucherUsage.releaseReason).toBe('customer changed mind');
    expect(paymentSession.status).toBe(PaymentSessionStatus.EXPIRED);
    expect(statusHistory).toHaveLength(2);
    expect(statusHistory[1]).toMatchObject({
      fromStatus: BookingStatus.PENDING_PAYMENT,
      toStatus: BookingStatus.CANCELLED,
      changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
    });
  });

  it('rejects cancellation after payment and rejects payment after cancellation', async () => {
    const paidFlow = await createPendingBooking();
    await harness.bookingService.completePayment(
      paidFlow.booking.bookingCode,
      paidFlow.booking.user.id,
    );

    await expect(
      harness.bookingService.cancelBooking(
        paidFlow.booking.bookingCode,
        paidFlow.booking.user.id,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_BOOKING_STATE });

    const cancelledFlow = await createPendingBooking();
    await harness.bookingService.cancelBooking(
      cancelledFlow.booking.bookingCode,
      cancelledFlow.booking.user.id,
    );

    await expect(
      harness.bookingService.completePayment(
        cancelledFlow.booking.bookingCode,
        cancelledFlow.booking.user.id,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.INVALID_BOOKING_STATE });
  });
});
