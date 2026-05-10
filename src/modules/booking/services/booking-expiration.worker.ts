import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import { BookingService } from './booking.service';
import { BOOKING_EXPIRATION_JOB_NAME } from '../constants';

@Injectable()
export class BookingExpirationWorkerService
  implements OnModuleInit, OnModuleDestroy
{
  private worker: Worker | null = null;

  constructor(
    private readonly bookingService: BookingService,
    private readonly configService: ConfigService,
  ) {}

  onModuleInit(): void {
    const queueName =
      this.configService.get<string>('queue.name') || 'booking-queue';
    const redisConfig = this.configService.get<{
      host: string;
      port: number;
      password?: string;
    }>('redis');

    this.worker = new Worker(
      queueName,
      async (job) => {
        if (job.name !== BOOKING_EXPIRATION_JOB_NAME) {
          return;
        }

        const bookingCode = job.data?.bookingCode as string | undefined;
        if (!bookingCode) {
          return;
        }

        await this.bookingService.processExpiration(bookingCode);
      },
      {
        connection: {
          host: redisConfig?.host || 'localhost',
          port: redisConfig?.port || 6379,
          password: redisConfig?.password,
        },
      },
    );

    this.worker.on('error', (err) => {
      console.error('BookingExpirationWorkerService: Worker error:', err);
    });

    this.worker.on('failed', (jobId, err) => {
      console.error('BookingExpirationWorkerService: Job failed:', jobId, err);
    });
  }

  async onModuleDestroy(): Promise<void> {
    console.log('BookingExpirationWorkerService: Destroying worker...');
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
    console.log('BookingExpirationWorkerService: Worker destroyed');
  }
}
