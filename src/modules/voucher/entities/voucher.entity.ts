import { Check, Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { VoucherDiscountType } from './voucher-discount-type.enum';
import { VoucherUsage } from './voucher-usage.entity';

@Entity({ name: 'vouchers' })
@Index('idx_vouchers_code', ['code'], { unique: true })
@Index('idx_vouchers_active_window', ['isActive', 'startsAt', 'endsAt'])
@Check(`"starts_at" <= "ends_at"`)
@Check(`"usage_quota" >= 1`)
@Check(`"per_user_limit" >= 1`)
export class Voucher extends BaseEntity {
  @Column({ type: 'varchar', length: 100 })
  code: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'discount_type', type: 'enum', enum: VoucherDiscountType })
  discountType: VoucherDiscountType;

  @Column({ name: 'discount_value', type: 'numeric', precision: 12, scale: 2 })
  discountValue: string;

  @Column({ name: 'usage_quota', type: 'int' })
  usageQuota: number;

  @Column({ name: 'per_user_limit', type: 'int' })
  perUserLimit: number;

  @Column({ name: 'starts_at', type: 'timestamptz' })
  startsAt: Date;

  @Column({ name: 'ends_at', type: 'timestamptz' })
  endsAt: Date;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @OneToMany(() => VoucherUsage, (usage) => usage.voucher)
  usages: VoucherUsage[];
}
