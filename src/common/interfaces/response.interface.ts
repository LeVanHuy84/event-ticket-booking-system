import type { ErrorPayload } from './error.interface';

export interface SuccessResponse<T = unknown> {
  success: true;
  data: T;
}

export interface ErrorResponse {
  success: false;
  error: ErrorPayload;
}

export type StandardResponse<T = unknown> = SuccessResponse<T> | ErrorResponse;
