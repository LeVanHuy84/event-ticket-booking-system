import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Matches,
  Min,
} from 'class-validator';

export class CreateBookingDto {
  @ApiProperty({
    description: 'Concert identifier',
    example: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'concertId must be an integer' })
  @Min(1, { message: 'concertId must be at least 1' })
  concertId: number;

  @ApiProperty({
    description: 'Ticket category identifier',
    example: 12,
  })
  @Type(() => Number)
  @IsInt({ message: 'ticketCategoryId must be an integer' })
  @Min(1, { message: 'ticketCategoryId must be at least 1' })
  ticketCategoryId: number;

  @ApiProperty({
    description: 'Ticket quantity',
    example: 2,
  })
  @Type(() => Number)
  @IsInt({ message: 'quantity must be an integer' })
  @Min(1, { message: 'quantity must be at least 1' })
  quantity: number;

  @ApiPropertyOptional({
    description: 'Optional voucher code',
    example: 'WELCOME50',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'voucherCode must be a string' })
  @MaxLength(100, { message: 'voucherCode must not exceed 100 characters' })
  @Matches(/^[A-Z0-9_-]+$/, {
    message:
      'voucherCode must contain only uppercase letters, digits, underscore, or hyphen',
  })
  voucherCode?: string;
}
