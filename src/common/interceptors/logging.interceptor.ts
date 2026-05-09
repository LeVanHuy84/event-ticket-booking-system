import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap, catchError } from 'rxjs';
import { REQUEST_ID_KEY } from '../constants/request.constants';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();

    const requestId = request[REQUEST_ID_KEY] as string | undefined;
    const method = request.method;
    const url = request.url;

    const startedAt = Date.now();

    this.logger.log(`${method} ${url} ${requestId ? `[${requestId}]` : ''}`);

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startedAt;

        this.logger.log(
          `${method} ${url} completed in ${duration}ms ${requestId ? `[${requestId}]` : ''}`,
        );
      }),
      catchError((error) => {
        const duration = Date.now() - startedAt;

        this.logger.error(
          `${method} ${url} failed in ${duration}ms ${requestId ? `[${requestId}]` : ''}`,
          error.stack,
        );

        throw error;
      }),
    );
  }
}
