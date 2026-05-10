import {
  IsDateString,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { VoucherDiscountType } from '../entities';

/**
 * DTO for creating vouchers via POST /operations/vouchers.
 */
export class CreateVoucherDto {
  @ApiProperty({
    description: 'Voucher code (uppercase letters, digits, underscore, hyphen)',
    example: 'WELCOME50',
    maxLength: 100,
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'code must be a string' })
  @IsNotEmpty({ message: 'code is required' })
  @MaxLength(100, { message: 'code must not exceed 100 characters' })
  @Matches(/^[A-Z0-9_-]{3,100}$/, {
    message:
      'code must be 3-100 chars and contain only uppercase letters, digits, underscore, or hyphen',
  })
  code: string;

  @ApiPropertyOptional({
    description: 'Voucher description for operation context',
    example: 'Launch week discount campaign',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString({ message: 'description must be a string' })
  description?: string;

  @ApiProperty({
    description: 'Voucher discount type',
    enum: VoucherDiscountType,
    example: VoucherDiscountType.FIXED_AMOUNT,
  })
  @IsEnum(VoucherDiscountType, {
    message: `discountType must be one of: ${Object.values(VoucherDiscountType).join(', ')}`,
  })
  discountType: VoucherDiscountType;

  @ApiProperty({
    description: 'Discount value in smallest currency unit',
    example: 50000,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'discountValue must be an integer' })
  @Min(1, { message: 'discountValue must be greater than 0' })
  discountValue: number;

  @ApiProperty({
    description: 'Maximum total usage count for this voucher',
    example: 100,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'usageQuota must be an integer' })
  @Min(1, { message: 'usageQuota must be greater than 0' })
  usageQuota: number;

  @ApiProperty({
    description: 'Maximum usage per user',
    example: 1,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'perUserLimit must be an integer' })
  @Min(1, { message: 'perUserLimit must be greater than 0' })
  perUserLimit: number;

  @ApiProperty({
    description: 'Voucher activation start time (ISO 8601)',
    example: '2026-05-09T00:00:00.000Z',
  })
  @IsDateString(
    {},
    { message: 'startsAt must be a valid ISO 8601 date string' },
  )
  startsAt: string;

  @ApiProperty({
    description: 'Voucher activation end time (ISO 8601)',
    example: '2026-06-09T23:59:59.000Z',
  })
  @IsDateString({}, { message: 'endsAt must be a valid ISO 8601 date string' })
  endsAt: string;
}

/**
 * DTO for updating voucher active status via PATCH /operations/vouchers/:id/status.
 */
export class UpdateVoucherStatusDto {
  @ApiProperty({
    description: 'Whether voucher is active',
    example: true,
  })
  @Type(() => Boolean)
  @IsNotEmpty({ message: 'isActive is required' })
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive: boolean;
}
