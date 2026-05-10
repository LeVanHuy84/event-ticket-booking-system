import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Worker } from 'bullmq';
import { BookingService } from './booking.service';
import { BookingExpirationWorkerService } from './booking-expiration.worker';
import { BOOKING_EXPIRATION_JOB_NAME } from '../constants';

const mockWorkerClose = jest.fn();
const mockWorkerOn = jest.fn().mockReturnThis();

jest.mock('bullmq', () => ({
  Worker: jest.fn().mockImplementation((queueName, processor, options) => ({
    queueName,
    processor,
    options,
    close: mockWorkerClose,
    on: mockWorkerOn,
  })),
}));

describe('BookingExpirationWorkerService', () => {
  let service: BookingExpirationWorkerService;

  const bookingService = {
    processExpiration: jest.fn(),
  };

  const configService = {
    get: jest.fn((key: string) => {
      if (key === 'queue.name') {
        return 'booking-queue';
      }

      if (key === 'redis') {
        return {
          host: 'redis-host',
          port: 6380,
          password: 'secret',
        };
      }

      return undefined;
    }),
  } as unknown as ConfigService;

  beforeEach(async () => {
    jest.clearAllMocks();
    mockWorkerOn.mockClear();

    const moduleRef = await Test.createTestingModule({
      providers: [
        BookingExpirationWorkerService,
        {
          provide: BookingService,
          useValue: bookingService,
        },
        {
          provide: ConfigService,
          useValue: configService,
        },
      ],
    }).compile();

    service = moduleRef.get(BookingExpirationWorkerService);
  });

  it('should create a BullMQ worker that forwards expiration jobs to the booking service', async () => {
    service.onModuleInit();

    expect(Worker).toHaveBeenCalledWith('booking-queue', expect.any(Function), {
      connection: {
        host: 'redis-host',
        port: 6380,
        password: 'secret',
      },
    });

    const worker = (Worker as unknown as jest.Mock).mock.results[0].value as {
      processor: (job: {
        name: string;
        data?: { bookingCode?: string };
      }) => Promise<void>;
    };

    await worker.processor({
      name: BOOKING_EXPIRATION_JOB_NAME,
      data: { bookingCode: 'BK-123' },
    });

    expect(bookingService.processExpiration).toHaveBeenCalledWith('BK-123');
  });

  it('should ignore unrelated jobs and missing booking codes', async () => {
    service.onModuleInit();

    const worker = (Worker as unknown as jest.Mock).mock.results[0].value as {
      processor: (job: {
        name: string;
        data?: { bookingCode?: string };
      }) => Promise<void>;
    };

    await worker.processor({
      name: 'other-job',
      data: { bookingCode: 'BK-1' },
    });
    await worker.processor({
      name: BOOKING_EXPIRATION_JOB_NAME,
      data: {},
    });

    expect(bookingService.processExpiration).not.toHaveBeenCalled();
  });

  it('should close the worker on module destroy', async () => {
    service.onModuleInit();

    await service.onModuleDestroy();

    expect(mockWorkerClose).toHaveBeenCalled();
  });
});
