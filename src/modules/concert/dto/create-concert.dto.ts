import { IsString, IsDateString, IsNotEmpty, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * DTO for creating a concert draft via POST /operations/concerts.
 * Created concerts start in DRAFT status and are not visible to customers.
 */
export class CreateConcertDto {
  @ApiProperty({
    description: 'Concert title',
    example: 'Summer Live 2026',
    minLength: 1,
  })
  @IsString({ message: 'title must be a string' })
  @IsNotEmpty({ message: 'title is required' })
  @MinLength(1, { message: 'title cannot be empty' })
  title: string;

  @ApiProperty({
    description: 'Detailed description of the concert',
    example:
      'Experience an unforgettable night of live music with top performing artists.',
  })
  @IsString({ message: 'description must be a string' })
  @IsNotEmpty({ message: 'description is required' })
  description: string;

  @ApiProperty({
    description: 'Concert event date and time (ISO 8601 format)',
    example: '2026-08-01T19:00:00.000Z',
  })
  @IsDateString(
    {},
    { message: 'eventDate must be a valid ISO 8601 date string' },
  )
  @IsNotEmpty({ message: 'eventDate is required' })
  eventDate: string;

  @ApiProperty({
    description: 'Venue name',
    example: 'Central Arena',
  })
  @IsString({ message: 'venueName must be a string' })
  @IsNotEmpty({ message: 'venueName is required' })
  @MinLength(1, { message: 'venueName cannot be empty' })
  venueName: string;
}

/**
 * DTO for updating concert status via PATCH /operations/concerts/:id/status.
 * Currently supports publishing a concert (changing from DRAFT to PUBLISHED).
 */
export class UpdateConcertStatusDto {
  @ApiProperty({
    description: 'Target sale status',
    example: 'PUBLISHED',
    enum: ['PUBLISHED'],
  })
  @IsString({ message: 'saleStatus must be a string' })
  @IsNotEmpty({ message: 'saleStatus is required' })
  saleStatus: string;
}

/**
 * DTO for concert operation response after create or update.
 */
export class OperationConcertResponseDto {
  @ApiProperty({
    description: 'Unique concert identifier',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Concert title',
    example: 'Summer Live 2026',
  })
  title: string;

  @ApiProperty({
    description: 'Concert description',
  })
  description: string;

  @ApiProperty({
    description: 'Concert event date',
    example: '2026-08-01T19:00:00.000Z',
  })
  eventDate: Date;

  @ApiProperty({
    description: 'Venue name',
    example: 'Central Arena',
  })
  venueName: string;

  @ApiProperty({
    description: 'Current sale status',
    example: 'DRAFT',
  })
  saleStatus: string;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2026-01-01T00:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'Last update timestamp',
    example: '2026-01-01T00:00:00.000Z',
  })
  updatedAt: Date;
}
