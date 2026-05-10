import { Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JobScheduler, Queue } from 'bullmq';
import { QueueService } from './queue.service';
import { QUEUE_CLIENT, QUEUE_SCHEDULER } from './queue.constants';

class QueueSchedulerProvider implements OnModuleDestroy {
  constructor(private readonly scheduler: JobScheduler) {}

  async onModuleDestroy(): Promise<void> {
    await this.scheduler.close();
  }
}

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
    {
      provide: QUEUE_SCHEDULER,
      useFactory: async (
        configService: ConfigService,
      ): Promise<JobScheduler> => {
        const queueName =
          configService.get<string>('queue.name') || 'booking-queue';
        const redisConfig = configService.get<{
          host: string;
          port: number;
          password?: string;
        }>('redis');
        const scheduler = new JobScheduler(queueName, {
          connection: {
            host: redisConfig?.host || 'localhost',
            port: redisConfig?.port || 6379,
            password: redisConfig?.password,
          },
        });
        await scheduler.waitUntilReady();
        return scheduler;
      },
      inject: [ConfigService],
    },
    {
      provide: QueueSchedulerProvider,
      useFactory: (scheduler: JobScheduler) =>
        new QueueSchedulerProvider(scheduler),
      inject: [QUEUE_SCHEDULER],
    },
    QueueService,
  ],
  exports: [QueueService],
})
export class QueueModule {}
