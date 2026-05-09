import { Check, Column, Entity, Index, JoinColumn, OneToOne } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { TicketCategory } from './ticket-category.entity';

@Entity({ name: 'ticket_inventory' })
@Index('idx_ticket_inventory_category_id', ['ticketCategory'], { unique: true })
@Check(`"total_quantity" >= 0`)
@Check(`"reserved_quantity" >= 0`)
@Check(`"sold_quantity" >= 0`)
@Check(`"available_quantity" >= 0`)
export class TicketInventory extends BaseEntity {
  @OneToOne(() => TicketCategory, (category) => category.inventory, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'ticket_category_id' })
  ticketCategory: TicketCategory;

  @Column({ name: 'total_quantity', type: 'int' })
  totalQuantity: number;

  @Column({ name: 'reserved_quantity', type: 'int', default: 0 })
  reservedQuantity: number;

  @Column({ name: 'sold_quantity', type: 'int', default: 0 })
  soldQuantity: number;

  @Column({ name: 'available_quantity', type: 'int', default: 0 })
  availableQuantity: number;

  @Column({ name: 'published_at', type: 'timestamptz' })
  publishedAt: Date;
}
