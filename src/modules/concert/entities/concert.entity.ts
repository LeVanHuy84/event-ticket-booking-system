import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from '../../../common/entities/base.entity';
import { TicketCategory } from './ticket-category.entity';
import { ConcertSaleStatus } from './concert-sale-status.enum';

@Entity({ name: 'concerts' })
@Index(['saleStatus'])
export class Concert extends BaseEntity {
  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ name: 'event_date', type: 'timestamptz' })
  eventDate: Date;

  @Column({ name: 'venue_name', type: 'varchar', length: 255 })
  venueName: string;

  @Column({
    name: 'sale_status',
    type: 'enum',
    enum: ConcertSaleStatus,
    default: ConcertSaleStatus.DRAFT,
  })
  saleStatus: ConcertSaleStatus;

  @OneToMany(() => TicketCategory, (category) => category.concert)
  categories: TicketCategory[];
}
