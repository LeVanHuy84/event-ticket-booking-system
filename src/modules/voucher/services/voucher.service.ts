import { HttpStatus, Injectable } from '@nestjs/common';
import { createPaginatedResponse } from '../../../common/responses';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';
import type { PaginatedResponse } from '../../../common/interfaces';
import { VoucherRepository } from '../repositories';
import {
  CreateVoucherDto,
  CustomerVoucherDetailDto,
  ListOperationVouchersQueryDto,
  OperationVoucherDto,
  UpdateVoucherStatusDto,
} from '../dto';
import { VoucherValidationResult } from '../interfaces';

@Injectable()
export class VoucherService {
  constructor(private readonly voucherRepository: VoucherRepository) {}

  async getPublicVoucherByCode(
    code: string,
  ): Promise<CustomerVoucherDetailDto> {
    const normalizedCode = code.trim().toUpperCase();
    const validation = await this.validateVoucherByCode(normalizedCode);

    return {
      voucherCode: validation.voucher.code,
      discountType: validation.voucher.discountType,
      discountValue: Number(validation.voucher.discountValue),
      maxUsage: validation.voucher.usageQuota,
      remainingUsage: validation.remainingUsage,
      startAt: validation.voucher.startsAt,
      endAt: validation.voucher.endsAt,
    };
  }

  async createVoucher(dto: CreateVoucherDto): Promise<OperationVoucherDto> {
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);

    if (startsAt > endsAt) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'startsAt must be before or equal to endsAt',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const normalizedCode = dto.code.trim().toUpperCase();
    const existing =
      await this.voucherRepository.findVoucherByCode(normalizedCode);

    if (existing) {
      throw new ApplicationException(
        {
          code: ErrorCode.CONFLICT,
          message: 'Voucher code already exists',
        },
        HttpStatus.CONFLICT,
      );
    }

    const created = await this.voucherRepository.createVoucher({
      code: normalizedCode,
      description: dto.description?.trim() || null,
      discountType: dto.discountType,
      discountValue: dto.discountValue,
      usageQuota: dto.usageQuota,
      perUserLimit: dto.perUserLimit,
      startsAt,
      endsAt,
      isActive: true,
    });

    return this.mapToOperationVoucherDto(created, 0);
  }

  async updateVoucherStatus(
    voucherId: number,
    dto: UpdateVoucherStatusDto,
  ): Promise<OperationVoucherDto> {
    const existing = await this.voucherRepository.findVoucherById(voucherId);

    if (!existing) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Voucher not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    const updated = await this.voucherRepository.updateVoucherStatus(
      voucherId,
      dto.isActive,
    );

    const usedCount = await this.voucherRepository.countConsumedUsage(
      updated.id,
    );
    return this.mapToOperationVoucherDto(updated, usedCount);
  }

  async listOperationVouchers(
    query: ListOperationVouchersQueryDto,
  ): Promise<PaginatedResponse<OperationVoucherDto>> {
    const page = query.page || 1;
    const limit = query.limit || 20;

    const { data, total } = await this.voucherRepository.findVouchers(
      page,
      limit,
      query.code,
    );

    const mapped = await Promise.all(
      data.map(async (voucher) => {
        const usedCount = await this.voucherRepository.countConsumedUsage(
          voucher.id,
        );
        return this.mapToOperationVoucherDto(voucher, usedCount);
      }),
    );

    return createPaginatedResponse(mapped, page, limit, total);
  }

  /**
   * Shared voucher validation helper for current API and future booking workflow usage.
   */
  async validateVoucherByCode(code: string): Promise<VoucherValidationResult> {
    const voucher = await this.voucherRepository.findVoucherByCode(code);

    if (!voucher) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Voucher not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    const now = new Date();
    if (!voucher.isActive || voucher.startsAt > now || voucher.endsAt < now) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher is inactive or outside its valid window',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const usedCount = await this.voucherRepository.countConsumedUsage(
      voucher.id,
    );
    const remainingUsage = voucher.usageQuota - usedCount;

    if (remainingUsage <= 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher has reached its usage limit',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    return {
      voucher,
      usedCount,
      remainingUsage,
    };
  }

  private mapToOperationVoucherDto(
    voucher: {
      id: number;
      code: string;
      description: string | null;
      discountType: import('../entities').VoucherDiscountType;
      discountValue: string;
      usageQuota: number;
      perUserLimit: number;
      startsAt: Date;
      endsAt: Date;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    usedCount: number,
  ): OperationVoucherDto {
    return {
      id: voucher.id,
      code: voucher.code,
      description: voucher.description,
      discountType: voucher.discountType,
      discountValue: Number(voucher.discountValue),
      usageQuota: voucher.usageQuota,
      usedCount,
      perUserLimit: voucher.perUserLimit,
      startsAt: voucher.startsAt,
      endsAt: voucher.endsAt,
      isActive: voucher.isActive,
      createdAt: voucher.createdAt,
      updatedAt: voucher.updatedAt,
    };
  }
}
