import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Queue } from 'bullmq';
import { REDIS_CLIENT } from '../redis/redis.constants';
import { QueueService } from './queue.service';
import { QUEUE_CLIENT } from './queue.constants';

@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: QUEUE_CLIENT,
      useFactory: (configService: ConfigService): Queue => {
        const queueName =
          configService.get<string>('queue.name') || 'booking-queue';
        const redisConfig = configService.get<{
          host: string;
          port: number;
          password?: string;
        }>('redis');
        const queueConfig = configService.get<{
          removeOnComplete?: number;
          removeOnFail?: number;
          expirationJobAttempts?: number;
          expirationJobBackoffDelayMs?: number;
        }>('queue');
        return new Queue(queueName, {
          connection: {
            host: redisConfig?.host || 'localhost',
            port: redisConfig?.port || 6379,
            password: redisConfig?.password,
          },
          defaultJobOptions: {
            attempts: queueConfig?.expirationJobAttempts ?? 3,
            backoff: {
              type: 'exponential',
              delay: queueConfig?.expirationJobBackoffDelayMs ?? 5000,
            },
            removeOnComplete: queueConfig?.removeOnComplete ?? 100,
            removeOnFail: queueConfig?.removeOnFail ?? 50,
          },
        });
      },
      inject: [ConfigService],
    },
    QueueService,
  ],
  exports: [QueueService],
})
export class QueueModule {}
