import { ApiProperty } from '@nestjs/swagger';

export class TicketCategoryDto {
  @ApiProperty({
    example: 1,
    description: 'Ticket category ID',
  })
  ticketCategoryId: number;

  @ApiProperty({
    example: 'VIP',
    description: 'Category name',
  })
  name: string;

  @ApiProperty({
    example: 150000,
    description: 'Ticket price',
  })
  price: number;

  @ApiProperty({
    example: 'IDR',
    description: 'Currency code',
  })
  currency: string;

  @ApiProperty({
    example: 50,
    description: 'Available quantity',
  })
  availableQuantity: number;
}

export class ConcertDataDto {
  @ApiProperty({
    example: 1,
    description: 'Concert ID',
  })
  id: number;

  @ApiProperty({
    example: 'Summer Live 2026',
    description: 'Concert title',
  })
  title: string;

  @ApiProperty({
    example: 'Open-air concert night',
    description: 'Concert description',
  })
  description: string;

  @ApiProperty({
    example: '2026-08-01T19:00:00.000Z',
    description: 'Concert event date',
  })
  eventDate: Date;

  @ApiProperty({
    example: 'Central Arena',
    description: 'Venue name',
  })
  venueName: string;

  @ApiProperty({
    example: 'PUBLISHED',
    description: 'Sale status',
  })
  saleStatus: string;

  @ApiProperty({
    type: [TicketCategoryDto],
    description: 'Ticket categories',
  })
  categories: TicketCategoryDto[];
}

export class ConcertResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({ type: ConcertDataDto })
  data: ConcertDataDto;
}
