import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Booking, BookingItem, BookingStatusHistory } from './entities';
import {
  BookingCustomerController,
  BookingOperationController,
} from './controllers';
import {
  BookingService,
  BookingStateService,
  BookingValidationService,
  BookingExpirationWorkerService,
  BookingQueryService,
  BookingCreationService,
  BookingTransitionService,
  BookingSideEffectService,
  BookingInfrastructureService,
} from './services';
import { BookingRepository } from './repositories';
import { BookingMapper } from './mappers';
import { QueueModule } from '../../queue/queue.module';
import { RedisModule } from '../../redis/redis.module';
import { TicketCategory, TicketInventory } from '../concert/entities';
import { Voucher, VoucherUsage } from '../voucher/entities';
import { PaymentSession } from '../payment/entities';

/**
 * Booking module manages booking creation, lifecycle, and querying.
 *
 * Responsibilities:
 * - Manage booking entity lifecycle (RECEIVED → PENDING_PAYMENT → PAID/CANCELLED)
 * - Enforce booking state transition rules
 * - Provide booking retrieval APIs for customers and operators
 * - Maintain booking audit history
 * - Support inventory reservation (coordinated with Concert module)
 * - Support voucher usage coordination (with Voucher module)
 */
@Module({
  imports: [
    QueueModule,
    RedisModule,
    TypeOrmModule.forFeature([
      Booking,
      BookingItem,
      BookingStatusHistory,
      TicketCategory,
      TicketInventory,
      Voucher,
      VoucherUsage,
      PaymentSession,
    ]),
  ],
  controllers: [BookingCustomerController, BookingOperationController],
  providers: [
    BookingService,
    BookingStateService,
    BookingValidationService,
    BookingExpirationWorkerService,
    BookingQueryService,
    BookingCreationService,
    BookingTransitionService,
    BookingSideEffectService,
    BookingInfrastructureService,
    BookingMapper,
    BookingRepository,
  ],
  exports: [
    BookingService,
    BookingStateService,
    BookingValidationService,
    BookingMapper,
    BookingRepository,
  ],
})
export class BookingModule {}
