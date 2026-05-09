import { Check, Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Booking } from './booking.entity';
import { TicketCategory } from '../../concert/entities/ticket-category.entity';

@Entity({ name: 'booking_items' })
@Unique('uq_booking_items_booking_category', ['booking', 'ticketCategory'])
@Check(`"quantity" > 0`)
export class BookingItem extends BaseEntity {
  @ManyToOne(() => Booking, (booking) => booking.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'booking_id' })
  booking: Booking;

  @ManyToOne(
    () => TicketCategory,
    (ticketCategory) => ticketCategory.bookingItems,
    {
      onDelete: 'RESTRICT',
    },
  )
  @JoinColumn({ name: 'ticket_category_id' })
  ticketCategory: TicketCategory;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ name: 'unit_price', type: 'numeric', precision: 12, scale: 2 })
  unitPrice: string;

  @Column({ name: 'line_total', type: 'numeric', precision: 12, scale: 2 })
  lineTotal: string;
}
