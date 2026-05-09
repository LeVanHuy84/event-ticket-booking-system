import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Observable } from 'rxjs';
import {
  REQUEST_ID_HEADER,
  REQUEST_ID_KEY,
} from '../constants/request.constants';

@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    const incomingId = request.headers[REQUEST_ID_HEADER] as string | undefined;
    const requestId = incomingId || randomUUID();

    request[REQUEST_ID_KEY] = requestId;
    response.setHeader(REQUEST_ID_HEADER, requestId);

    return next.handle();
  }
}
