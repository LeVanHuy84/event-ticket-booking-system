import { IsInt, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Pagination metadata included in paginated responses.
 * Provides information about the current page, total items, and total pages.
 */
export class PaginationMetaDto {
  @ApiProperty({
    description: 'Current page number (1-indexed)',
    example: 1,
    type: 'integer',
  })
  @IsInt()
  @Min(1)
  page: number;

  @ApiProperty({
    description: 'Items per page',
    example: 20,
    type: 'integer',
  })
  @IsInt()
  @Min(1)
  limit: number;

  @ApiProperty({
    description: 'Total number of items',
    example: 125,
    type: 'integer',
  })
  @IsInt()
  @Min(0)
  totalItems: number;

  @ApiProperty({
    description: 'Total number of pages',
    example: 7,
    type: 'integer',
  })
  @IsInt()
  @Min(0)
  totalPages: number;

  constructor(page: number, limit: number, totalItems: number) {
    this.page = page;
    this.limit = limit;
    this.totalItems = totalItems;
    this.totalPages = Math.ceil(totalItems / limit);
  }
}
