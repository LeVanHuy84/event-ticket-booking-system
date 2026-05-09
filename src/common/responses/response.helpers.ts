import type { ErrorPayload } from '../interfaces/error.interface';
import type {
  ErrorResponse,
  SuccessResponse,
} from '../interfaces/response.interface';

export function createSuccessResponse<T>(data: T): SuccessResponse<T> {
  return {
    success: true,
    data,
  };
}

export function createErrorResponse(error: ErrorPayload): ErrorResponse {
  return {
    success: false,
    error,
  };
}
