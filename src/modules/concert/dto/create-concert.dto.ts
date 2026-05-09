import {
  IsString,
  IsDateString,
  IsOptional,
  IsNotEmpty,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateConcertDto {
  @ApiProperty({
    example: 'Summer Live 2026',
    description: 'Concert title',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    example: 'Open-air concert night',
    description: 'Concert description',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({
    example: '2026-08-01T19:00:00.000Z',
    description: 'Concert event date',
  })
  @IsDateString()
  @IsNotEmpty()
  eventDate: string;

  @ApiProperty({
    example: 'Central Arena',
    description: 'Venue name',
  })
  @IsString()
  @IsNotEmpty()
  venueName: string;
}
