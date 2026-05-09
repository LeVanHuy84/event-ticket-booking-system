import { ApiProperty } from '@nestjs/swagger';

export class ConcertListItemDto {
  @ApiProperty({
    example: 1,
    description: 'Concert ID',
  })
  id: number;

  @ApiProperty({
    example: 'Summer Live 2026',
    description: 'Concert title',
  })
  title: string;

  @ApiProperty({
    example: '2026-08-01T19:00:00.000Z',
    description: 'Concert event date',
  })
  eventDate: Date;

  @ApiProperty({
    example: 'Central Arena',
    description: 'Venue name',
  })
  venueName: string;

  @ApiProperty({
    example: 'PUBLISHED',
    description: 'Sale status',
  })
  saleStatus: string;

  @ApiProperty({
    example: 2,
    description: 'Number of ticket categories',
  })
  categoryCount: number;
}

export class ConcertListResponseDto {
  @ApiProperty({ example: true })
  success: boolean;

  @ApiProperty({
    type: [ConcertListItemDto],
  })
  data: ConcertListItemDto[];
}
