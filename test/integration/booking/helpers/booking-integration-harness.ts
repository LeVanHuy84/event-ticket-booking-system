import { DataSource, Repository } from 'typeorm';
import { BookingService } from 'src/modules/booking/services';
import {
  Booking,
  BookingItem,
  BookingStatusHistory,
} from 'src/modules/booking/entities';
import {
  Concert,
  TicketCategory,
  TicketInventory,
} from 'src/modules/concert/entities';
import { User } from 'src/modules/auth/entities/user.entity';
import { PaymentSession } from 'src/modules/payment/entities';
import { Voucher, VoucherUsage } from 'src/modules/voucher/entities';
import { truncateAllTables } from '../../setup/database-cleaner';
import {
  buildConcertFixture,
  buildTicketCategoryFixture,
  buildTicketInventoryFixture,
  buildUserFixture,
  buildVoucherFixture,
} from '../fixtures/booking-fixtures';
import { createBookingIntegrationApp } from '../../setup/create-testing-app';

type CreatedConcertFixture = {
  concert: Concert;
  category: TicketCategory;
  inventory: TicketInventory;
};

type CreatedVoucherFixture = {
  voucher: Voucher;
};

export type BookingIntegrationHarness = {
  dataSource: DataSource;
  bookingService: BookingService;
  resetDatabase: () => Promise<void>;
  close: () => Promise<void>;
  createCustomer: (overrides?: Partial<User>) => Promise<User>;
  createPublishedConcertWithInventory: (
    overrides?: Partial<Concert> & {
      ticketCategory?: Partial<TicketCategory>;
      inventory?: Partial<TicketInventory>;
    },
  ) => Promise<CreatedConcertFixture>;
  createVoucherCampaign: (
    overrides?: Partial<Voucher>,
  ) => Promise<CreatedVoucherFixture>;
  bookingRepo: Repository<Booking>;
  bookingItemRepo: Repository<BookingItem>;
  historyRepo: Repository<BookingStatusHistory>;
  inventoryRepo: Repository<TicketInventory>;
  voucherUsageRepo: Repository<VoucherUsage>;
  paymentSessionRepo: Repository<PaymentSession>;
};

export async function createBookingIntegrationHarness(): Promise<BookingIntegrationHarness> {
  const app = await createBookingIntegrationApp();

  return {
    dataSource: app.dataSource,
    bookingService: app.bookingService,
    resetDatabase: app.resetDatabase,
    close: app.close,
    bookingRepo: app.dataSource.getRepository(Booking),
    bookingItemRepo: app.dataSource.getRepository(BookingItem),
    historyRepo: app.dataSource.getRepository(BookingStatusHistory),
    inventoryRepo: app.dataSource.getRepository(TicketInventory),
    voucherUsageRepo: app.dataSource.getRepository(VoucherUsage),
    paymentSessionRepo: app.dataSource.getRepository(PaymentSession),
    createCustomer: async (overrides: Partial<User> = {}) => {
      const userRepo = app.dataSource.getRepository(User);
      return userRepo.save(userRepo.create(buildUserFixture(overrides)));
    },
    createPublishedConcertWithInventory: async (overrides = {}) => {
      const {
        ticketCategory: ticketCategoryOverrides,
        inventory: inventoryOverrides,
        ...concertOverrides
      } = overrides;

      const concertRepo = app.dataSource.getRepository(Concert);
      const categoryRepo = app.dataSource.getRepository(TicketCategory);
      const inventoryRepo = app.dataSource.getRepository(TicketInventory);

      const concert = await concertRepo.save(
        concertRepo.create(buildConcertFixture(concertOverrides)),
      );

      const category = await categoryRepo.save(
        categoryRepo.create(
          buildTicketCategoryFixture(concert, ticketCategoryOverrides ?? {}),
        ),
      );

      const inventory = await inventoryRepo.save(
        inventoryRepo.create(
          buildTicketInventoryFixture(category, inventoryOverrides ?? {}),
        ),
      );

      return { concert, category, inventory };
    },
    createVoucherCampaign: async (overrides: Partial<Voucher> = {}) => {
      const voucherRepo = app.dataSource.getRepository(Voucher);
      const voucher = await voucherRepo.save(
        voucherRepo.create(buildVoucherFixture(overrides)),
      );
      return { voucher };
    },
  };
}

export async function cleanupBookingIntegrationHarness(
  harness: BookingIntegrationHarness,
): Promise<void> {
  await truncateAllTables(harness.dataSource);
}
