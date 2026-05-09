import { PaginationMetaDto } from '../dto/pagination-meta.dto';

/**
 * Paginated response structure with metadata.
 * Used for all list endpoints that support pagination.
 */
export interface PaginatedResponse<T = unknown> {
  success: true;
  data: T[];
  meta: PaginationMetaDto;
}

/**
 * Paginated response type that can be success or error.
 */
export type PaginatedResponseResult<T = unknown> =
  | PaginatedResponse<T>
  | {
      success: false;
      error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
      };
    };
