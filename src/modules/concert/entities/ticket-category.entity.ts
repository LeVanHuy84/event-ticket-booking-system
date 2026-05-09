import { Column, Entity, Index, ManyToOne, OneToMany, OneToOne } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { Concert } from './concert.entity';
import { TicketInventory } from './ticket-inventory.entity';
import { BookingItem } from 'src/modules/booking/entities';

@Entity({ name: 'ticket_categories' })
@Index(['concert'])
export class TicketCategory extends BaseEntity {
  @ManyToOne(() => Concert, (concert) => concert.categories, {
    onDelete: 'CASCADE',
  })
  concert: Concert;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'numeric', precision: 12, scale: 2 })
  price: string;

  @Column({ type: 'varchar', length: 3 })
  currency: string;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @OneToOne(() => TicketInventory, (inventory) => inventory.ticketCategory, {
    cascade: true,
  })
  inventory: TicketInventory;

  @OneToMany(() => BookingItem, (item) => item.ticketCategory)
  bookingItems: BookingItem[];
}
