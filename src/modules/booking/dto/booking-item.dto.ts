import { ApiProperty } from '@nestjs/swagger';

/**
 * Booking item line item DTO.
 * Represents a single ticket category within a booking.
 */
export class BookingItemDto {
  @ApiProperty({
    description: 'Ticket category identifier',
    example: 1,
  })
  ticketCategoryId: number;

  @ApiProperty({
    description: 'Ticket category name',
    example: 'VIP',
  })
  categoryName: string;

  @ApiProperty({
    description: 'Quantity of tickets',
    example: 2,
  })
  quantity: number;

  @ApiProperty({
    description: 'Unit price per ticket',
    example: '150.00',
  })
  unitPrice: string;

  @ApiProperty({
    description: 'Total for this line item',
    example: '300.00',
  })
  lineTotal: string;
}
