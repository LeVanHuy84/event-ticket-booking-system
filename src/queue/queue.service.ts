import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { QUEUE_CLIENT } from './queue.constants';

@Injectable()
export class QueueService implements OnModuleDestroy {
  constructor(@Inject(QUEUE_CLIENT) private readonly queue: Queue) {}

  getQueue(): Queue {
    return this.queue;
  }

  async onModuleDestroy(): Promise<void> {
    await this.queue.close();
  }
}
