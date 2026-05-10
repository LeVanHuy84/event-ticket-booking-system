import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto';
import { BookingStatus } from '../entities';

export class GetBookingsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by booking status',
    enum: BookingStatus,
    example: BookingStatus.PENDING_PAYMENT,
  })
  @IsOptional()
  @IsEnum(BookingStatus, {
    message: `status must be one of: ${Object.values(BookingStatus).join(', ')}`,
  })
  status?: BookingStatus;

  @ApiPropertyOptional({
    description: 'Filter by booking code',
    example: 'BK20260510001',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'bookingCode must be a string' })
  @MaxLength(50, { message: 'bookingCode must not exceed 50 characters' })
  @Matches(/^[A-Z0-9_-]+$/, {
    message:
      'bookingCode must contain only uppercase letters, digits, underscore, or hyphen',
  })
  bookingCode?: string;

  @ApiPropertyOptional({
    description: 'Filter by customer user ID',
    example: 1,
  })
  @Type(() => Number)
  @IsOptional()
  @IsInt({ message: 'userId must be an integer' })
  @Min(1, { message: 'userId must be at least 1' })
  userId?: number;
}
