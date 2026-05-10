import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { BookingStatus } from '../entities';

/**
 * Operator booking status update payload.
 * Only controlled manual transitions are allowed in the current scope.
 */
export class UpdateBookingStatusDto {
  @ApiProperty({
    description: 'Target booking status for the manual update',
    enum: [BookingStatus.PAID, BookingStatus.CANCELLED],
    example: BookingStatus.CANCELLED,
  })
  @IsIn([BookingStatus.PAID, BookingStatus.CANCELLED])
  status: BookingStatus.PAID | BookingStatus.CANCELLED;

  @ApiPropertyOptional({
    description: 'Optional reason recorded in the booking audit trail',
    example: 'Manual cancellation after customer support review',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
