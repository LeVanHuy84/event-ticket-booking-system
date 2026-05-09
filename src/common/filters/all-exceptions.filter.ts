import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ApplicationException } from '../exceptions/application.exception';
import { ErrorCode } from '../exceptions/error-code.enum';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: {
      success: false;
      error: {
        code: string;
        message: string;
        details?: Record<string, unknown>;
      };
    } = {
      success: false,
      error: {
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      },
    };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (exception instanceof ApplicationException) {
        body = {
          success: false,
          error: {
            code: exception.code,
            message: exception.message,
            details: exception.details,
          },
        };
      } else if (typeof exceptionResponse === 'string') {
        body = {
          success: false,
          error: {
            code: ErrorCode.BAD_REQUEST,
            message: exceptionResponse,
          },
        };
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null
      ) {
        const payload = exceptionResponse as Record<string, unknown>;
        body = {
          success: false,
          error: {
            code: (payload.code as string) || ErrorCode.BAD_REQUEST,
            message: (payload.message as string) || exception.message,
            details: (payload.details as Record<string, unknown>) || undefined,
          },
        };
      }
    } else if (exception instanceof Error) {
      this.logger.error('Unhandled exception', exception.stack);
    }

    if (status === HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response.status(status).json(body);
  }
}
