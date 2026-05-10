import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Booking } from './booking.entity';
import { BookingStatus } from './booking-status.enum';
import { BookingStatusHistoryChangedByType } from './booking-status-history-changed-by-type.enum';

@Entity({ name: 'booking_status_history' })
@Index('idx_booking_status_history_booking_created_at', [
  'booking',
  'createdAt',
])
export class BookingStatusHistory extends BaseEntity {
  @ManyToOne(() => Booking, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking;

  @Column({ name: 'from_status', type: 'enum', enum: BookingStatus })
  fromStatus: BookingStatus;

  @Column({ name: 'to_status', type: 'enum', enum: BookingStatus })
  toStatus: BookingStatus;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({
    name: 'changed_by_type',
    type: 'enum',
    enum: BookingStatusHistoryChangedByType,
  })
  changedByType: BookingStatusHistoryChangedByType;

  @Column({ name: 'changed_by_id', type: 'int', nullable: true })
  changedById: number | null;
}
