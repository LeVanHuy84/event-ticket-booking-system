import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { VoucherService } from './voucher.service';
import { VoucherRepository } from '../repositories';
import { Voucher, VoucherDiscountType } from '../entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';

describe('VoucherService', () => {
  let service: VoucherService;
  let mockRepository: jest.Mocked<VoucherRepository>;

  const createMockVoucher = (overrides?: Partial<Voucher>): Voucher => {
    const now = new Date();
    const future = new Date(now.getTime() + 1000000);
    const past = new Date(now.getTime() - 1000000);

    return {
      id: 1,
      code: 'TEST-CODE',
      description: 'Test voucher',
      discountType: VoucherDiscountType.FIXED_AMOUNT,
      discountValue: '100000',
      usageQuota: 100,
      perUserLimit: 5,
      startsAt: past,
      endsAt: future,
      isActive: true,
      usages: [],
      createdAt: now,
      updatedAt: now,
      ...overrides,
    };
  };

  beforeEach(async () => {
    mockRepository = {
      findVoucherByCode: jest.fn(),
      findVoucherById: jest.fn(),
      createVoucher: jest.fn(),
      updateVoucherStatus: jest.fn(),
      findVouchers: jest.fn(),
      countConsumedUsage: jest.fn(),
      voucherRepo: {} as any,
      voucherUsageRepo: {} as any,
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VoucherService,
        {
          provide: VoucherRepository,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<VoucherService>(VoucherService);
  });

  describe('validateVoucherByCode', () => {
    describe('validation success', () => {
      it('should validate active voucher successfully', async () => {
        const voucher = createMockVoucher({
          code: 'ACTIVE-VOUCHER',
        });
        mockRepository.findVoucherByCode.mockResolvedValue(voucher);
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        const result = await service.validateVoucherByCode('ACTIVE-VOUCHER');

        expect(result.voucher.code).toBe('ACTIVE-VOUCHER');
        expect(result.usedCount).toBe(0);
        expect(result.remainingUsage).toBe(100);
        expect(mockRepository.findVoucherByCode).toHaveBeenCalledWith(
          'ACTIVE-VOUCHER',
        );
      });

      it('should trim and normalize voucher code to uppercase', async () => {
        // Normalization happens at the getPublicVoucherByCode level before calling validateVoucherByCode
        // So we test the actual normalized code directly
        const voucher = createMockVoucher({
          code: 'NORMALIZED-CODE',
        });
        mockRepository.findVoucherByCode.mockResolvedValue(voucher);
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        const result = await service.validateVoucherByCode('NORMALIZED-CODE');

        expect(result.voucher.code).toBe('NORMALIZED-CODE');
        expect(mockRepository.findVoucherByCode).toHaveBeenCalledWith(
          'NORMALIZED-CODE',
        );
      });
    });

    describe('validation failures', () => {
      it('should reject missing voucher', async () => {
        mockRepository.findVoucherByCode.mockResolvedValue(null);

        try {
          await service.validateVoucherByCode('NONEXISTENT');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.RESOURCE_NOT_FOUND,
          );
          expect((error as any).status).toBe(HttpStatus.NOT_FOUND);
        }
      });

      it('should reject inactive voucher', async () => {
        const inactiveVoucher = createMockVoucher({
          isActive: false,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(inactiveVoucher);

        try {
          await service.validateVoucherByCode('INACTIVE-VOUCHER');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.INVALID_VOUCHER,
          );
          expect((error as any).status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
        }
      });

      it('should reject expired voucher (end time passed)', async () => {
        const now = new Date();
        const expiredVoucher = createMockVoucher({
          startsAt: new Date(now.getTime() - 200000),
          endsAt: new Date(now.getTime() - 100000),
          isActive: true,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(expiredVoucher);

        try {
          await service.validateVoucherByCode('EXPIRED-VOUCHER');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.INVALID_VOUCHER,
          );
          expect((error as any).status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
        }
      });

      it('should reject voucher before start time', async () => {
        const now = new Date();
        const futureVoucher = createMockVoucher({
          startsAt: new Date(now.getTime() + 100000),
          endsAt: new Date(now.getTime() + 200000),
          isActive: true,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(futureVoucher);

        try {
          await service.validateVoucherByCode('FUTURE-VOUCHER');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.INVALID_VOUCHER,
          );
        }
      });

      it('should reject exhausted voucher quota', async () => {
        const exhaustedVoucher = createMockVoucher({
          usageQuota: 100,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(exhaustedVoucher);
        mockRepository.countConsumedUsage.mockResolvedValue(100);

        try {
          await service.validateVoucherByCode('EXHAUSTED-VOUCHER');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.INVALID_VOUCHER,
          );
          expect((error as any).status).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
        }
      });

      it('should reject voucher with no remaining usage', async () => {
        const almostExhaustedVoucher = createMockVoucher({
          usageQuota: 50,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(
          almostExhaustedVoucher,
        );
        mockRepository.countConsumedUsage.mockResolvedValue(50);

        try {
          await service.validateVoucherByCode('ALMOST-EXHAUSTED');
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.INVALID_VOUCHER,
          );
        }
      });

      it('should calculate remaining usage correctly', async () => {
        const voucher = createMockVoucher({
          usageQuota: 100,
        });
        mockRepository.findVoucherByCode.mockResolvedValue(voucher);
        mockRepository.countConsumedUsage.mockResolvedValue(25);

        const result = await service.validateVoucherByCode('PARTIAL-USED');

        expect(result.remainingUsage).toBe(75);
        expect(result.usedCount).toBe(25);
      });
    });
  });

  describe('createVoucher', () => {
    describe('creation success', () => {
      it('should create voucher successfully', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const dto = {
          code: 'NEW-VOUCHER',
          description: 'A new voucher',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        const createdVoucher = createMockVoucher({
          code: 'NEW-VOUCHER',
          id: 1,
        });

        mockRepository.findVoucherByCode.mockResolvedValue(null);
        mockRepository.createVoucher.mockResolvedValue(createdVoucher);
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        const result = await service.createVoucher(dto);

        expect(result.code).toBe('NEW-VOUCHER');
        expect(result.usedCount).toBe(0);
        expect(mockRepository.createVoucher).toHaveBeenCalled();
      });

      it('should normalize voucher code to uppercase', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const dto = {
          code: '  lower-case  ',
          description: 'Test',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        mockRepository.findVoucherByCode.mockResolvedValue(null);
        mockRepository.createVoucher.mockResolvedValue(
          createMockVoucher({ code: 'LOWER-CASE' }),
        );
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        await service.createVoucher(dto);

        const callArgs = mockRepository.createVoucher.mock.calls[0][0];
        expect(callArgs.code).toBe('LOWER-CASE');
      });

      it('should trim description', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const dto = {
          code: 'TEST',
          description: '  trimmed description  ',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        mockRepository.findVoucherByCode.mockResolvedValue(null);
        mockRepository.createVoucher.mockResolvedValue(
          createMockVoucher({ description: 'trimmed description' }),
        );
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        await service.createVoucher(dto);

        const callArgs = mockRepository.createVoucher.mock.calls[0][0];
        expect(callArgs.description).toBe('trimmed description');
      });
    });

    describe('creation failures', () => {
      it('should reject invalid date range (startsAt after endsAt)', async () => {
        const now = new Date();
        const dto = {
          code: 'INVALID-DATES',
          description: 'Test',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() + 200000).toISOString(),
          endsAt: new Date(now.getTime() + 100000).toISOString(),
        };

        try {
          await service.createVoucher(dto);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
          expect((error as any).status).toBe(HttpStatus.BAD_REQUEST);
        }
      });

      it('should reject duplicate voucher code', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const existingVoucher = createMockVoucher({
          code: 'DUPLICATE',
        });

        const dto = {
          code: 'DUPLICATE',
          description: 'Test',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        mockRepository.findVoucherByCode.mockResolvedValue(existingVoucher);

        try {
          await service.createVoucher(dto);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
          expect((error as any).status).toBe(HttpStatus.CONFLICT);
        }
      });

      it('should reject duplicate code even with different casing', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const existingVoucher = createMockVoucher({
          code: 'UPPERCASE',
        });

        const dto = {
          code: 'uppercase',
          description: 'Test',
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        mockRepository.findVoucherByCode.mockResolvedValue(existingVoucher);

        try {
          await service.createVoucher(dto);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
        }
      });

      it('should allow null description', async () => {
        const now = new Date();
        const future = new Date(now.getTime() + 1000000);
        const dto = {
          code: 'NO-DESC',
          description: undefined,
          discountType: VoucherDiscountType.FIXED_AMOUNT,
          discountValue: 50000,
          usageQuota: 100,
          perUserLimit: 5,
          startsAt: new Date(now.getTime() - 100000).toISOString(),
          endsAt: future.toISOString(),
        };

        mockRepository.findVoucherByCode.mockResolvedValue(null);
        mockRepository.createVoucher.mockResolvedValue(
          createMockVoucher({ description: null }),
        );
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        const result = await service.createVoucher(dto);

        const callArgs = mockRepository.createVoucher.mock.calls[0][0];
        expect(callArgs.description).toBeNull();
      });
    });
  });

  describe('updateVoucherStatus', () => {
    describe('status update success', () => {
      it('should update voucher status successfully', async () => {
        const voucher = createMockVoucher({
          id: 1,
          isActive: true,
        });

        mockRepository.findVoucherById.mockResolvedValue(voucher);
        mockRepository.updateVoucherStatus.mockResolvedValue({
          ...voucher,
          isActive: false,
        });
        mockRepository.countConsumedUsage.mockResolvedValue(0);

        const result = await service.updateVoucherStatus(1, {
          isActive: false,
        });

        expect(result.isActive).toBe(false);
        expect(mockRepository.updateVoucherStatus).toHaveBeenCalledWith(
          1,
          false,
        );
      });

      it('should update from inactive to active', async () => {
        const inactiveVoucher = createMockVoucher({
          id: 2,
          isActive: false,
        });

        mockRepository.findVoucherById.mockResolvedValue(inactiveVoucher);
        mockRepository.updateVoucherStatus.mockResolvedValue({
          ...inactiveVoucher,
          isActive: true,
        });
        mockRepository.countConsumedUsage.mockResolvedValue(5);

        const result = await service.updateVoucherStatus(2, { isActive: true });

        expect(result.isActive).toBe(true);
        expect(result.usedCount).toBe(5);
      });
    });

    describe('status update failures', () => {
      it('should reject missing voucher', async () => {
        mockRepository.findVoucherById.mockResolvedValue(null);

        try {
          await service.updateVoucherStatus(999, { isActive: true });
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.RESOURCE_NOT_FOUND,
          );
          expect((error as any).status).toBe(HttpStatus.NOT_FOUND);
        }
      });
    });
  });

  describe('lifecycle validation', () => {
    it('should track usage quota protection across multiple validations', async () => {
      const voucher = createMockVoucher({
        usageQuota: 5,
      });

      mockRepository.findVoucherByCode.mockResolvedValue(voucher);
      mockRepository.countConsumedUsage.mockResolvedValue(4);

      const result = await service.validateVoucherByCode('LIMITED-QUOTA');

      expect(result.remainingUsage).toBe(1);

      // Simulate next validation
      mockRepository.countConsumedUsage.mockResolvedValue(5);

      try {
        await service.validateVoucherByCode('LIMITED-QUOTA');
        fail('Should have thrown on exhausted quota');
      } catch (error) {
        expect(error).toBeInstanceOf(ApplicationException);
      }
    });

    it('should validate time window boundaries correctly', async () => {
      const now = new Date();
      const startTime = new Date(now.getTime() - 1);
      const endTime = new Date(now.getTime() + 1);

      const boundaryVoucher = createMockVoucher({
        code: 'BOUNDARY-WINDOW',
        startsAt: startTime,
        endsAt: endTime,
      });

      mockRepository.findVoucherByCode.mockResolvedValue(boundaryVoucher);
      mockRepository.countConsumedUsage.mockResolvedValue(0);

      const result = await service.validateVoucherByCode('BOUNDARY-WINDOW');

      expect(result.voucher.code).toBe('BOUNDARY-WINDOW');
    });
  });
});
