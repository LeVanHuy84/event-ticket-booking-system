import { ErrorCode } from 'src/common/exceptions/error-code.enum';
import { VoucherUsageStatus } from 'src/modules/voucher/entities';
import { createBookingIntegrationHarness } from './helpers/booking-integration-harness';

type AttemptResult =
  | { ok: true; bookingCode: string }
  | { ok: false; code: string | undefined };

describe('Booking concurrency integration', () => {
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

  async function runConcurrentBookingAttempts(params: {
    concertId: number;
    ticketCategoryId: number;
    quantity: number;
    userIds: number[];
    voucherCode?: string;
  }): Promise<AttemptResult[]> {
    return Promise.all(
      params.userIds.map(async (userId, index) => {
        try {
          const booking = await harness.bookingService.createBooking(
            {
              concertId: params.concertId,
              ticketCategoryId: params.ticketCategoryId,
              quantity: params.quantity,
              voucherCode: params.voucherCode,
            },
            { id: userId },
            `concurrent-${userId}-${index}`,
          );

          return { ok: true as const, bookingCode: booking.bookingCode };
        } catch (error) {
          return {
            ok: false as const,
            code: (error as { code?: string }).code,
          };
        }
      }),
    );
  }

  it('prevents overselling when ten concurrent bookings compete for five tickets', async () => {
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 5,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 5,
      },
    });
    const users = await Promise.all(
      Array.from({ length: 10 }, () => harness.createCustomer()),
    );

    const results = await runConcurrentBookingAttempts({
      concertId: fixture.concert.id,
      ticketCategoryId: fixture.category.id,
      quantity: 1,
      userIds: users.map((user) => user.id),
    });

    const successes = results.filter((result) => result.ok);
    const failures = results.filter((result) => !result.ok);
    const bookings = await harness.bookingRepo.find();
    const bookingItems = await harness.bookingItemRepo.find();
    const statusHistory = await harness.historyRepo.find();
    const inventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });

    expect(successes).toHaveLength(5);
    expect(failures).toHaveLength(5);
    expect(
      failures.every(
        (failure) => failure.code === ErrorCode.INSUFFICIENT_INVENTORY,
      ),
    ).toBe(true);
    expect(bookings).toHaveLength(5);
    expect(bookingItems).toHaveLength(5);
    expect(statusHistory).toHaveLength(5);
    expect(inventory.totalQuantity).toBe(5);
    expect(inventory.availableQuantity).toBe(0);
    expect(inventory.reservedQuantity).toBe(5);
    expect(inventory.soldQuantity).toBe(0);
  });

  it('honors the voucher quota under concurrent booking load', async () => {
    const fixture = await harness.createPublishedConcertWithInventory({
      inventory: {
        totalQuantity: 10,
        reservedQuantity: 0,
        soldQuantity: 0,
        availableQuantity: 10,
      },
    });
    const { voucher } = await harness.createVoucherCampaign({
      usageQuota: 3,
      perUserLimit: 10,
    });
    const users = await Promise.all(
      Array.from({ length: 10 }, () => harness.createCustomer()),
    );

    const results = await runConcurrentBookingAttempts({
      concertId: fixture.concert.id,
      ticketCategoryId: fixture.category.id,
      quantity: 1,
      voucherCode: voucher.code,
      userIds: users.map((user) => user.id),
    });

    const successes = results.filter((result) => result.ok);
    const failures = results.filter((result) => !result.ok);
    const bookings = await harness.bookingRepo.find();
    const bookingItems = await harness.bookingItemRepo.find();
    const voucherUsages = await harness.voucherUsageRepo.find({
      relations: ['voucher', 'booking'],
    });
    const inventory = await harness.inventoryRepo.findOneOrFail({
      where: { ticketCategory: { id: fixture.category.id } },
      relations: ['ticketCategory'],
    });

    expect(successes).toHaveLength(3);
    expect(failures).toHaveLength(7);
    expect(
      failures.every((failure) => failure.code === ErrorCode.INVALID_VOUCHER),
    ).toBe(true);
    expect(bookings).toHaveLength(3);
    expect(bookingItems).toHaveLength(3);
    expect(voucherUsages).toHaveLength(3);
    expect(
      voucherUsages.every(
        (usage) => usage.status === VoucherUsageStatus.ACTIVE,
      ),
    ).toBe(true);
    expect(inventory.totalQuantity).toBe(10);
    expect(inventory.availableQuantity).toBe(7);
    expect(inventory.reservedQuantity).toBe(3);
    expect(inventory.soldQuantity).toBe(0);
  });
});
