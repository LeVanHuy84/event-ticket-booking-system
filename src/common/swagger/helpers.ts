import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from './error-response.dto';
import { Type } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, getSchemaPath } from '@nestjs/swagger';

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

/**
 * Swagger decorator for paginated list endpoints.
 * Documents the response with success flag, data array, and pagination metadata.
 *
 * @param dataType - The type of items in the data array
 * @param status - HTTP status code (default 200) * @returns Decorator that applies API response documentation
 *
 * @example
 * @Get()
 * @ApiPaginatedResponse(ConcertListItemDto)
 * public listConcerts() { ... }
 */
export const ApiPaginatedResponse = <TModel extends Type<unknown>>(
  dataDto: TModel,
) => {
  return applyDecorators(
    ApiExtraModels(dataDto),
    ApiOkResponse({
      schema: {
        allOf: [
          {
            type: 'object',
            properties: {
              success: {
                type: 'boolean',
                example: true,
              },
              data: {
                type: 'array',
                items: {
                  $ref: getSchemaPath(dataDto),
                },
              },
              meta: {
                type: 'object',
                properties: {
                  page: {
                    type: 'integer',
                    example: 1,
                  },
                  limit: {
                    type: 'integer',
                    example: 20,
                  },
                  totalItems: {
                    type: 'integer',
                    example: 125,
                  },
                  totalPages: {
                    type: 'integer',
                    example: 7,
                  },
                },
              },
            },
          },
        ],
      },
    }),
  );
};
