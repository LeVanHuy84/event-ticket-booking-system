import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class BookingCodeParamDto {
  @ApiProperty({
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  @IsString({ message: 'bookingCode must be a string' })
  @IsNotEmpty({ message: 'bookingCode is required' })
  @MaxLength(50, { message: 'bookingCode must not exceed 50 characters' })
  @Matches(/^[A-Z0-9_-]+$/, {
    message:
      'bookingCode must contain only uppercase letters, digits, underscore, or hyphen',
  })
  bookingCode: string;
}
