import type { PaginatedResponse } from '../interfaces/pagination.interface';
import { PaginationMetaDto } from '../dto/pagination-meta.dto';

/**
 * Creates a paginated success response.
 *
 * @param data - Array of items to include in the response
 * @param page - Current page number (1-indexed)
 * @param limit - Items per page
 * @param totalItems - Total number of items
 * @returns Paginated response object
 */
export function createPaginatedResponse<T>(
  data: T[],
  page: number,
  limit: number,
  totalItems: number,
): PaginatedResponse<T> {
  return {
    success: true,
    data,
    meta: new PaginationMetaDto(page, limit, totalItems),
  };
}

/**
 * Creates a paginated success response using pre-calculated metadata.
 *
 * @param data - Array of items to include in the response
 * @param meta - Pagination metadata
 * @returns Paginated response object
 */
export function createPaginatedResponseWithMeta<T>(
  data: T[],
  meta: PaginationMetaDto,
): PaginatedResponse<T> {
  return {
    success: true,
    data,
    meta,
  };
}
