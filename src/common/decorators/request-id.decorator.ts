import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { REQUEST_ID_KEY } from '../constants/request.constants';

export const RequestId = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => {
    const request = context.switchToHttp().getRequest();
    return request[REQUEST_ID_KEY] as string | undefined;
  },
);
