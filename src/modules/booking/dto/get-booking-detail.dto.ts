import { ApiProperty } from '@nestjs/swagger';
import { BookingItemDto } from './booking-item.dto';

/**
 * Customer booking detail response DTO.
 * Contains full booking information for customer tracking.
 */
export class GetBookingDetailDto {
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
    description: 'Concert title',
    example: 'Summer Live 2026',
  })
  concertTitle: string;

  @ApiProperty({
    description: 'Concert event date',
    example: '2026-08-01T19:00:00.000Z',
  })
  eventDate: string;

  @ApiProperty({
    description: 'Subtotal amount before discount',
    example: '300.00',
  })
  subtotalAmount: string;

  @ApiProperty({
    description: 'Discount amount from voucher',
    example: '30.00',
  })
  discountAmount: string;

  @ApiProperty({
    description: 'Final total amount',
    example: '270.00',
  })
  totalAmount: string;

  @ApiProperty({
    description: 'When the booking was created',
    example: '2026-05-10T10:00:00.000Z',
  })
  reservedAt: string;

  @ApiProperty({
    description: 'Payment deadline (if pending)',
    example: '2026-05-10T11:00:00.000Z',
    nullable: true,
  })
  paymentDeadlineAt: string | null;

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

  @ApiProperty({
    description: 'Reason for cancellation (if applicable)',
    example: 'User requested cancellation',
    nullable: true,
  })
  cancelReason: string | null;

  @ApiProperty({
    description: 'Applied voucher code, if any',
    example: 'WELCOME50',
    nullable: true,
  })
  voucherCode: string | null;

  @ApiProperty({
    description: 'Voucher discount amount, if any',
    example: '30.00',
    nullable: true,
  })
  voucherDiscountAmount: string | null;

  @ApiProperty({
    type: [BookingItemDto],
    description: 'Line items in the booking',
  })
  items: BookingItemDto[];
}
