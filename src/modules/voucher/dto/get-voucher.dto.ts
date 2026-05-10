import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { VoucherDiscountType } from '../entities';

/**
 * DTO for customer voucher lookup: GET /vouchers/:code.
 */
export class CustomerVoucherDetailDto {
  @ApiProperty({
    description: 'Voucher code',
    example: 'WELCOME50',
  })
  voucherCode: string;

  @ApiProperty({
    description: 'Discount type',
    enum: VoucherDiscountType,
    example: VoucherDiscountType.FIXED_AMOUNT,
  })
  discountType: VoucherDiscountType;

  @ApiProperty({
    description: 'Discount value in smallest currency unit',
    example: 50000,
  })
  discountValue: number;

  @ApiProperty({
    description: 'Maximum total usage count for this voucher',
    example: 100,
  })
  maxUsage: number;

  @ApiProperty({
    description: 'Remaining usage count available',
    example: 55,
  })
  remainingUsage: number;

  @ApiProperty({
    description: 'Start time of voucher active window',
    example: '2026-05-09T00:00:00.000Z',
  })
  startAt: Date;

  @ApiProperty({
    description: 'End time of voucher active window',
    example: '2026-06-09T23:59:59.000Z',
  })
  endAt: Date;
}

/**
 * DTO for voucher data in operation APIs.
 */
export class OperationVoucherDto {
  @ApiProperty({
    description: 'Voucher identifier',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Voucher code',
    example: 'WELCOME50',
  })
  code: string;

  @ApiPropertyOptional({
    description: 'Voucher description',
    example: 'Launch week discount campaign',
  })
  description: string | null;

  @ApiProperty({
    description: 'Discount type',
    enum: VoucherDiscountType,
    example: VoucherDiscountType.FIXED_AMOUNT,
  })
  discountType: VoucherDiscountType;

  @ApiProperty({
    description: 'Discount value in smallest currency unit',
    example: 50000,
  })
  discountValue: number;

  @ApiProperty({
    description: 'Total usage quota',
    example: 100,
  })
  usageQuota: number;

  @ApiProperty({
    description: 'Total consumed usage count (ACTIVE + USED)',
    example: 45,
  })
  usedCount: number;

  @ApiProperty({
    description: 'Maximum usage per user',
    example: 1,
  })
  perUserLimit: number;

  @ApiProperty({
    description: 'Voucher active start time',
    example: '2026-05-09T00:00:00.000Z',
  })
  startsAt: Date;

  @ApiProperty({
    description: 'Voucher active end time',
    example: '2026-06-09T23:59:59.000Z',
  })
  endsAt: Date;

  @ApiProperty({
    description: 'Whether voucher is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-05-09T09:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2026-05-09T09:00:00.000Z',
  })
  updatedAt: Date;
}
