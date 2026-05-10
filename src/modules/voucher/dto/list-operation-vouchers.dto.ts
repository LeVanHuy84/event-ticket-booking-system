import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';
import { PaginationQueryDto } from '../../../common/dto';

/**
 * Query DTO for GET /operations/vouchers.
 * Supports pagination and lightweight code filtering.
 */
export class ListOperationVouchersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by voucher code (exact match, case-insensitive)',
    example: 'WELCOME50',
  })
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsOptional()
  @IsString({ message: 'code must be a string' })
  @MaxLength(100, { message: 'code must not exceed 100 characters' })
  @Matches(/^[A-Z0-9_-]{3,100}$/, {
    message:
      'code must be 3-100 chars and contain only uppercase letters, digits, underscore, or hyphen',
  })
  code?: string;
}
