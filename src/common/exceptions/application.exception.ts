import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from './error-code.enum';

export interface ApplicationExceptionOptions {
  code: ErrorCode | string;
  message: string;
  details?: Record<string, unknown>;
}

export class ApplicationException extends HttpException {
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    options: ApplicationExceptionOptions,
    statusCode: number = HttpStatus.BAD_REQUEST,
  ) {
    const body = {
      code: options.code,
      message: options.message,
      details: options.details,
    };

    super(body, statusCode);
    this.code = options.code;
    this.details = options.details;
  }
}
