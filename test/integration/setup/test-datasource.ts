import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { User } from 'src/modules/auth/entities/user.entity';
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
import { PaymentSession } from 'src/modules/payment/entities';
import { Voucher, VoucherUsage } from 'src/modules/voucher/entities';

export const bookingIntegrationEntities = [
  User,
  Concert,
  TicketCategory,
  TicketInventory,
  Booking,
  BookingItem,
  BookingStatusHistory,
  Voucher,
  VoucherUsage,
  PaymentSession,
];

export function createBookingIntegrationDataSourceOptions(): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    host: process.env.DB_HOST || 'localhost',
    port: Number.parseInt(process.env.DB_PORT || '5432', 10),
    username: process.env.DB_USERNAME || 'postgres',
    password: process.env.DB_PASSWORD || 'password',
    database: process.env.DB_DATABASE || 'event_booking',
    entities: bookingIntegrationEntities,
    synchronize: true,
    dropSchema: false,
    logging: false,
    retryAttempts: 1,
    retryDelay: 0,
    extra: {
      max: 20,
    },
  };
}
