import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Voucher } from './voucher.entity';
import { User } from '../../auth/entities/user.entity';
import { Booking } from '../../booking/entities/booking.entity';
import { VoucherUsageStatus } from './voucher-usage-status.enum';

@Entity({ name: 'voucher_usages' })
@Index('idx_voucher_usages_voucher_user_active', ['voucher', 'user'], {
  where: `"status" = 'ACTIVE'`,
  unique: true,
})
@Index('idx_voucher_usages_booking_created_at', ['booking', 'createdAt'])
export class VoucherUsage extends BaseEntity {
  @ManyToOne(() => Voucher, (voucher) => voucher.usages, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'voucher_id' })
  voucher: Voucher;

  @ManyToOne(() => User, (user) => user.voucherUsages, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Booking, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking | null;

  @Column({
    type: 'enum',
    enum: VoucherUsageStatus,
    default: VoucherUsageStatus.ACTIVE,
  })
  status: VoucherUsageStatus;

  @Column({ name: 'reserved_at', type: 'timestamptz', nullable: true })
  reservedAt: Date | null;

  @Column({ name: 'used_at', type: 'timestamptz', nullable: true })
  usedAt: Date | null;

  @Column({ name: 'released_at', type: 'timestamptz', nullable: true })
  releasedAt: Date | null;

  @Column({ name: 'release_reason', type: 'text', nullable: true })
  releaseReason: string | null;
}
