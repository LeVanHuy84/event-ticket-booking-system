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
        const redisConfig = configService.get('redis');
        return new Queue(queueName, {
          connection: {
            host: redisConfig.host,
            port: redisConfig.port,
            password: redisConfig.password,
          },
          defaultJobOptions: {
            removeOnComplete:
              configService.get<number>('queue.removeOnComplete') ?? 100,
            removeOnFail: configService.get<number>('queue.removeOnFail') ?? 50,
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
