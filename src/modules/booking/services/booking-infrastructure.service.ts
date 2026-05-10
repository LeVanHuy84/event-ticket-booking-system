import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { QueryFailedError } from 'typeorm';
import { QueueService } from '../../../queue/queue.service';
import { RedisService } from '../../../redis/redis.service';
import {
  BOOKING_EXPIRATION_JOB_NAME,
  BOOKING_IDEMPOTENCY_KEY_PREFIX,
  DEFAULT_RESERVATION_TIMEOUT_MINUTES,
} from '../constants';

/**
 * BookingInfrastructureService contains infrastructure-focused helpers only:
 * - Redis idempotency cache
 * - BullMQ expiration scheduling
 * - reservation timeout config
 * - PostgreSQL unique violation detection
 */
@Injectable()
export class BookingInfrastructureService {
  constructor(
    private readonly queueService: QueueService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {}

  async cacheIdempotencyResult(
    idempotencyKey: string,
    bookingCode: string,
  ): Promise<void> {
    try {
      const client = this.redisService.getClient();
      const ttlSeconds = 24 * 60 * 60;
      await client.set(
        `${BOOKING_IDEMPOTENCY_KEY_PREFIX}${idempotencyKey}`,
        bookingCode,
        { EX: ttlSeconds },
      );
    } catch {
      // best effort
    }
  }

  async getCachedBookingCode(idempotencyKey: string): Promise<string | null> {
    try {
      const client = this.redisService.getClient();
      return await client.get(
        `${BOOKING_IDEMPOTENCY_KEY_PREFIX}${idempotencyKey}`,
      );
    } catch {
      return null;
    }
  }

  async scheduleExpirationJob(
    bookingCode: string,
    paymentDeadlineAt: Date,
  ): Promise<void> {
    try {
      const queue = this.queueService.getQueue();
      const queueConfig = this.configService.get<{
        removeOnComplete?: number;
        removeOnFail?: number;
        expirationJobAttempts?: number;
        expirationJobBackoffDelayMs?: number;
      }>('queue');
      const delay = Math.max(paymentDeadlineAt.getTime() - Date.now(), 0);
      await queue.add(
        BOOKING_EXPIRATION_JOB_NAME,
        { bookingCode },
        {
          jobId: `booking-expiration-${bookingCode}`,
          delay: delay,
          attempts: queueConfig?.expirationJobAttempts ?? 3,
          backoff: {
            type: 'exponential',
            delay: queueConfig?.expirationJobBackoffDelayMs ?? 5000,
          },
          removeOnComplete: queueConfig?.removeOnComplete ?? 100,
          removeOnFail: queueConfig?.removeOnFail ?? 50,
        },
      );
    } catch (error) {
      console.error(
        'BookingInfrastructureService: Failed to schedule expiration job:',
        error,
      );
      // best effort
    }
  }

  getReservationTimeoutMinutes(): number {
    return (
      this.configService.get<number>('app.bookingReservationTimeoutMinutes') ??
      DEFAULT_RESERVATION_TIMEOUT_MINUTES
    );
  }

  isUniqueViolation(error: QueryFailedError): boolean {
    return Boolean(
      (error as { driverError?: { code?: string } }).driverError?.code ===
      '23505',
    );
  }
}
