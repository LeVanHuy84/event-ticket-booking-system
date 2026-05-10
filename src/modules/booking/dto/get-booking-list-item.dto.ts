import { ApiProperty } from '@nestjs/swagger';

/**
 * Operation API booking list item DTO.
 * Compact view for listing bookings in operator interface.
 */
export class GetBookingListItemDto {
  @ApiProperty({
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  bookingCode: string;

  @ApiProperty({
    description: 'Booking status',
    enum: ['RECEIVED', 'PENDING_PAYMENT', 'PAID', 'CANCELLED'],
    example: 'PENDING_PAYMENT',
  })
  status: string;

  @ApiProperty({
    description: 'Customer user ID',
    example: 1,
  })
  userId: number;

  @ApiProperty({
    description: 'Concert ID',
    example: 1,
  })
  concertId: number;

  @ApiProperty({
    description: 'Concert title',
    example: 'Summer Live 2026',
  })
  concertTitle: string;

  @ApiProperty({
    description: 'Total booking amount',
    example: '270.00',
  })
  totalAmount: string;

  @ApiProperty({
    description: 'When the booking was created',
    example: '2026-05-10T10:00:00.000Z',
  })
  reservedAt: string;

  @ApiProperty({
    description: 'When payment was completed (if paid)',
    example: '2026-05-10T10:30:00.000Z',
    nullable: true,
  })
  paidAt: string | null;

  @ApiProperty({
    description: 'When booking was cancelled (if cancelled)',
    example: '2026-05-10T10:50:00.000Z',
    nullable: true,
  })
  cancelledAt: string | null;
}
