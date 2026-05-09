import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from './error-response.dto';
import { Type } from '@nestjs/common';

export const ApiStandardErrors = () =>
  applyDecorators(
    ApiResponse({
      status: 400,
      description: 'Bad Request',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 401,
      description: 'Unauthorized',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 403,
      description: 'Forbidden',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 404,
      description: 'Not Found',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 409,
      description: 'Conflict',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 422,
      description: 'Unprocessable Entity',
      type: ErrorResponseDto,
    }),
    ApiResponse({
      status: 500,
      description: 'Internal Server Error',
      type: ErrorResponseDto,
    }),
  );

export const ApiSuccess = <TModel extends Type<unknown>>(
  type: TModel,
  status = 200,
) =>
  ApiResponse({
    status,
    description: 'Success',
    type,
  });
