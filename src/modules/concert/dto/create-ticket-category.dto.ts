import {
  IsString,
  IsInt,
  IsNotEmpty,
  Min,
  MinLength,
  IsOptional,
  Length,
  IsBoolean,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * DTO for creating a ticket category via POST /operations/concerts/:id/categories.
 * Can only be added to unpublished (DRAFT) concerts.
 * Creates both the ticket category and its initial inventory.
 */
export class CreateTicketCategoryDto {
  @ApiProperty({
    description: 'Category name (e.g., VIP, Standard)',
    example: 'VIP',
    minLength: 1,
  })
  @IsString({ message: 'name must be a string' })
  @IsNotEmpty({ message: 'name is required' })
  @MinLength(1, { message: 'name cannot be empty' })
  name: string;

  @ApiProperty({
    description:
      'Category price in smallest currency unit (e.g., cents for VND)',
    example: 150000,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'price must be an integer' })
  @Min(1, { message: 'price must be greater than 0' })
  price: number;

  @ApiProperty({
    description: 'Total number of tickets available for this category',
    example: 100,
    minimum: 1,
  })
  @Type(() => Number)
  @IsInt({ message: 'totalQuantity must be an integer' })
  @Min(1, { message: 'totalQuantity must be greater than 0' })
  totalQuantity: number;

  @ApiProperty({
    description: 'Currency code (ISO 4217)',
    example: 'VND',
    minLength: 3,
    maxLength: 3,
    required: false,
    default: 'VND',
  })
  @IsOptional()
  @IsString({ message: 'currency must be a string' })
  @Length(3, 3, { message: 'currency must be exactly 3 characters' })
  currency?: string;

  @ApiProperty({
    description: 'Display sort order',
    example: 0,
    minimum: 0,
    required: false,
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'sortOrder must be an integer' })
  @Min(0, { message: 'sortOrder must be greater than or equal to 0' })
  sortOrder?: number;

  @ApiProperty({
    description: 'Whether this category is active',
    example: true,
    required: false,
    default: true,
  })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean({ message: 'isActive must be a boolean' })
  isActive?: boolean;
}

/**
 * DTO for ticket category response.
 */
export class TicketCategoryResponseDto {
  @ApiProperty({
    description: 'Unique ticket category identifier',
    example: 1,
  })
  id: number;

  @ApiProperty({
    description: 'Concert identifier',
    example: 1,
  })
  concertId: number;

  @ApiProperty({
    description: 'Category name',
    example: 'VIP',
  })
  name: string;

  @ApiProperty({
    description: 'Price in smallest currency unit',
    example: 150000,
  })
  price: string;

  @ApiProperty({
    description: 'Currency code',
    example: 'VND',
  })
  currency: string;

  @ApiProperty({
    description: 'Display sort order',
    example: 0,
  })
  sortOrder: number;

  @ApiProperty({
    description: 'Whether category is active',
    example: true,
  })
  isActive: boolean;

  @ApiProperty({
    description: 'Total tickets for this category',
    example: 100,
  })
  totalQuantity: number;

  @ApiProperty({
    description: 'Currently reserved tickets',
    example: 0,
  })
  reservedQuantity: number;

  @ApiProperty({
    description: 'Available tickets for booking',
    example: 100,
  })
  availableQuantity: number;

  @ApiProperty({
    description: 'When category was created',
    example: '2026-05-09T09:00:00.000Z',
  })
  createdAt: Date;

  @ApiProperty({
    description: 'When category was last updated',
    example: '2026-05-09T09:00:00.000Z',
  })
  updatedAt: Date;
}
