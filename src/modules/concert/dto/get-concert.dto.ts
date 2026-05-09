import { ApiProperty } from '@nestjs/swagger';

/**
 * Ticket category summary in concert list view.
 * Shows pricing and availability information without detailed inventory.
 */
export class TicketCategorySummaryDto {
  @ApiProperty({
    description: 'Unique identifier for the ticket category',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Category name (e.g., VIP, Standard)',
    example: 'VIP',
  })
  name: string;

  @ApiProperty({
    description: 'Price in the specified currency',
    example: '150.00',
  })
  price: string;

  @ApiProperty({
    description: 'Currency code',
    example: 'VND',
  })
  currency: string;

  @ApiProperty({
    description: 'Number of tickets available for purchase',
    example: 450,
  })
  availableQuantity: number;

  @ApiProperty({
    description: 'Sort order for displaying categories',
    example: 1,
  })
  sortOrder: number;

  @ApiProperty({
    description: 'Whether this category is active',
    example: true,
  })
  isActive: boolean;
}

/**
 * Concert list item DTO for paginated GET /concerts response.
 * Shows basic concert information without detailed categories.
 */
export class GetConcertListItemDto {
  @ApiProperty({
    description: 'Unique concert identifier',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Concert title',
    example: 'Summer Live 2026',
  })
  title: string;

  @ApiProperty({
    description: 'Concert event date and time',
    example: '2026-08-01T19:00:00.000Z',
  })
  eventDate: Date;

  @ApiProperty({
    description: 'Venue name',
    example: 'Central Arena',
  })
  venueName: string;

  @ApiProperty({
    description: 'Sale status (DRAFT, PUBLISHED)',
    example: 'PUBLISHED',
  })
  saleStatus: string;

  @ApiProperty({
    description: 'Number of ticket categories available',
    example: 3,
  })
  categoryCount: number;
}

/**
 * Concert detail DTO for GET /concerts/:id response.
 * Includes full ticket category details and inventory information.
 */
export class GetConcertDetailDto {
  @ApiProperty({
    description: 'Unique concert identifier',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Concert title',
    example: 'Summer Live 2026',
  })
  title: string;

  @ApiProperty({
    description: 'Detailed description of the concert',
    example:
      'Experience an unforgettable night of live music featuring top artists.',
  })
  description: string;

  @ApiProperty({
    description: 'Concert event date and time',
    example: '2026-08-01T19:00:00.000Z',
  })
  eventDate: Date;

  @ApiProperty({
    description: 'Venue name and location',
    example: 'Central Arena',
  })
  venueName: string;

  @ApiProperty({
    description: 'Sale status',
    example: 'PUBLISHED',
  })
  saleStatus: string;

  @ApiProperty({
    type: [TicketCategorySummaryDto],
    description: 'Array of available ticket categories with pricing',
  })
  categories: TicketCategorySummaryDto[];

  @ApiProperty({
    description: 'Concert creation timestamp',
    example: '2026-01-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Concert last update timestamp',
    example: '2026-01-01T00:00:00.000Z',
  })
  updatedAt: Date;
}
