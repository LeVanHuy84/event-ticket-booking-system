import { Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Booking } from '../../booking/entities/booking.entity';
import { PaymentSessionStatus } from './payment-session-status.enum';

@Entity({ name: 'payment_sessions' })
@Index('idx_payment_sessions_booking_id', ['booking'], { unique: true })
export class PaymentSession extends BaseEntity {
  @OneToOne(() => Booking, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking;

  @Column({
    type: 'enum',
    enum: PaymentSessionStatus,
    default: PaymentSessionStatus.PENDING,
  })
  status: PaymentSessionStatus;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt: Date | null;
}
