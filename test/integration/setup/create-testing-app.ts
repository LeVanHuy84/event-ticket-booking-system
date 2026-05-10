import { ConfigService } from '@nestjs/config';
import { TestingModule, Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { QueueService } from 'src/queue/queue.service';
import { RedisService } from 'src/redis/redis.service';
import { BookingMapper } from 'src/modules/booking/mappers';
import { BookingRepository } from 'src/modules/booking/repositories';
import {
  BookingCreationService,
  BookingInfrastructureService,
  BookingQueryService,
  BookingService,
  BookingSideEffectService,
  BookingStateService,
  BookingTransitionService,
  BookingValidationService,
} from 'src/modules/booking/services';
import {
  bookingIntegrationEntities,
  createBookingIntegrationDataSourceOptions,
} from './test-datasource';
import { truncateAllTables } from './database-cleaner';

type MockQueueClient = {
  add: jest.Mock;
  close: jest.Mock;
};

type MockRedisClient = {
  get: jest.Mock;
  set: jest.Mock;
  quit: jest.Mock;
};

export type BookingIntegrationTestingApp = {
  moduleRef: TestingModule;
  dataSource: DataSource;
  bookingService: BookingService;
  bookingRepository: BookingRepository;
  queueClient: MockQueueClient;
  redisClient: MockRedisClient;
  resetDatabase: () => Promise<void>;
  close: () => Promise<void>;
};

function createMockConfigService(): ConfigService {
  const values = new Map<string, unknown>([
    ['app.bookingReservationTimeoutMinutes', 15],
    [
      'queue',
      {
        removeOnComplete: 100,
        removeOnFail: 50,
        expirationJobAttempts: 3,
        expirationJobBackoffDelayMs: 5000,
      },
    ],
    ['queue.name', 'booking-queue'],
    ['redis', { host: 'localhost', port: 6379, password: undefined }],
  ]);

  return {
    get: <T>(key: string): T => values.get(key) as T,
  } as ConfigService;
}

export async function createBookingIntegrationApp(): Promise<BookingIntegrationTestingApp> {
  const redisStore = new Map<string, string>();
  const scheduledJobs: Array<{ name: string; data: unknown }> = [];

  const queueClient: MockQueueClient = {
    add: jest.fn(async (name: string, data: unknown) => {
      scheduledJobs.push({ name, data });
      return { name, data };
    }),
    close: jest.fn(async () => undefined),
  };

  const redisClient: MockRedisClient = {
    get: jest.fn(async (key: string) => redisStore.get(key) ?? null),
    set: jest.fn(async (key: string, value: string) => {
      redisStore.set(key, value);
      return 'OK';
    }),
    quit: jest.fn(async () => 'OK'),
  };

  const moduleRef = await Test.createTestingModule({
    imports: [
      TypeOrmModule.forRoot(createBookingIntegrationDataSourceOptions()),
      TypeOrmModule.forFeature(bookingIntegrationEntities),
    ],
    providers: [
      BookingService,
      BookingQueryService,
      BookingCreationService,
      BookingTransitionService,
      BookingStateService,
      BookingValidationService,
      BookingSideEffectService,
      BookingInfrastructureService,
      BookingRepository,
      BookingMapper,
      {
        provide: ConfigService,
        useValue: createMockConfigService(),
      },
      {
        provide: QueueService,
        useValue: {
          getQueue: () => queueClient,
        },
      },
      {
        provide: RedisService,
        useValue: {
          getClient: () => redisClient,
        },
      },
    ],
  }).compile();

  await moduleRef.init();

  const dataSource = moduleRef.get(DataSource);

  return {
    moduleRef,
    dataSource,
    bookingService: moduleRef.get(BookingService),
    bookingRepository: moduleRef.get(BookingRepository),
    queueClient,
    redisClient,
    resetDatabase: async () => {
      await truncateAllTables(dataSource);
    },
    close: async () => {
      await moduleRef.close();
    },
  };
}
