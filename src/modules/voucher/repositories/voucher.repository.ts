import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  Voucher,
  VoucherUsage,
  VoucherUsageStatus,
  VoucherDiscountType,
} from '../entities';

@Injectable()
export class VoucherRepository {
  constructor(
    @InjectRepository(Voucher)
    private readonly voucherRepo: Repository<Voucher>,
    @InjectRepository(VoucherUsage)
    private readonly voucherUsageRepo: Repository<VoucherUsage>,
  ) {}

  async findVoucherByCode(code: string): Promise<Voucher | null> {
    return this.voucherRepo.findOne({
      where: { code },
    });
  }

  async findVoucherById(id: number): Promise<Voucher | null> {
    return this.voucherRepo.findOne({
      where: { id },
    });
  }

  async createVoucher(data: {
    code: string;
    description: string | null;
    discountType: VoucherDiscountType;
    discountValue: number;
    usageQuota: number;
    perUserLimit: number;
    startsAt: Date;
    endsAt: Date;
    isActive: boolean;
  }): Promise<Voucher> {
    const voucher = this.voucherRepo.create({
      code: data.code,
      description: data.description,
      discountType: data.discountType,
      discountValue: data.discountValue.toFixed(2),
      usageQuota: data.usageQuota,
      perUserLimit: data.perUserLimit,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      isActive: data.isActive,
    });

    return this.voucherRepo.save(voucher);
  }

  async updateVoucherStatus(id: number, isActive: boolean): Promise<Voucher> {
    await this.voucherRepo.update({ id }, { isActive });
    return (await this.voucherRepo.findOne({ where: { id } })) as Voucher;
  }

  async findVouchers(
    page: number,
    limit: number,
    code?: string,
  ): Promise<{ data: Voucher[]; total: number }> {
    const where = code ? { code } : {};

    const [data, total] = await this.voucherRepo.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  /**
   * Count consumed usages (ACTIVE + USED) for quota checks.
   */
  async countConsumedUsage(voucherId: number): Promise<number> {
    return this.voucherUsageRepo.count({
      where: {
        voucher: { id: voucherId },
        status: In([VoucherUsageStatus.ACTIVE, VoucherUsageStatus.USED]),
      },
    });
  }
}
