import { ApiProperty } from '@nestjs/swagger';

export class ErrorDetailDto {
  @ApiProperty({ example: 'ERROR_CODE' })
  code: string;

  @ApiProperty({ example: 'A human readable error message' })
  message: string;

  @ApiProperty({ required: false, type: Object })
  details?: Record<string, unknown>;
}

export class ErrorResponseDto {
  @ApiProperty({ example: false })
  success: boolean;

  @ApiProperty({ type: () => ErrorDetailDto })
  error: ErrorDetailDto;
}
