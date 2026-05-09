import { ApplicationException } from './application.exception';

export class DomainException extends ApplicationException {
  constructor(
    code: string,
    message: string,
    details?: Record<string, unknown>,
    statusCode: number = 422,
  ) {
    super({ code, message, details }, statusCode);
  }
}
