import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  OneToOne,
} from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Concert } from '../../concert/entities/concert.entity';
import { User } from '../../auth/entities/user.entity';
import { BookingStatus } from './booking-status.enum';
import { BookingItem } from './booking-item.entity';
import { BookingStatusHistory } from './booking-status-history.entity';
import { VoucherUsage } from '../../voucher/entities/voucher-usage.entity';
import { PaymentSession } from '../../payment/entities/payment-session.entity';

@Entity({ name: 'bookings' })
@Index('idx_bookings_booking_code', ['bookingCode'], { unique: true })
@Index('idx_bookings_idempotency_key', ['idempotencyKey'], {
  unique: true,
  where: 'idempotency_key IS NOT NULL',
})
@Index('idx_bookings_user_created_at', ['user', 'createdAt'])
@Index('idx_bookings_status_created_at', ['status', 'createdAt'])
export class Booking extends BaseEntity {
  @Column({ name: 'booking_code', type: 'varchar', length: 100 })
  bookingCode: string;

  @ManyToOne(() => User, (user) => user.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @ManyToOne(() => Concert, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'concert_id' })
  concert: Concert;

  @Column({
    type: 'enum',
    enum: BookingStatus,
    default: BookingStatus.RECEIVED,
  })
  status: BookingStatus;

  @Column({
    name: 'idempotency_key',
    type: 'varchar',
    length: 255,
    nullable: true,
  })
  idempotencyKey: string | null;

  @Column({
    name: 'subtotal_amount',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  subtotalAmount: string;

  @Column({
    name: 'discount_amount',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  discountAmount: string;

  @Column({
    name: 'total_amount',
    type: 'numeric',
    precision: 12,
    scale: 2,
    default: 0,
  })
  totalAmount: string;

  @Column({ name: 'reserved_at', type: 'timestamptz', nullable: true })
  reservedAt: Date | null;

  @Column({ name: 'payment_deadline_at', type: 'timestamptz', nullable: true })
  paymentDeadlineAt: Date | null;

  @Column({ name: 'paid_at', type: 'timestamptz', nullable: true })
  paidAt: Date | null;

  @Column({ name: 'cancelled_at', type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @Column({ name: 'cancel_reason', type: 'text', nullable: true })
  cancelReason: string | null;

  @OneToMany(() => BookingItem, (item) => item.booking, {
    cascade: ['insert', 'update'],
  })
  items: BookingItem[];

  @OneToMany(() => BookingStatusHistory, (history) => history.booking)
  statusHistory: BookingStatusHistory[];

  @OneToMany(() => VoucherUsage, (usage) => usage.booking)
  voucherUsages: VoucherUsage[];

  @OneToOne(() => PaymentSession, (paymentSession) => paymentSession.booking)
  paymentSession: PaymentSession;
}
