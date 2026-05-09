import { Controller, Get, Param, Query, ParseIntPipe } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ConcertService } from '../services/concert.service';
import { GetConcertListItemDto, GetConcertDetailDto } from '../dto';
import { createPaginatedResponse } from '../../../common/responses';
import { PaginationQueryDto } from '../../../common/dto';
import {
  ApiPaginatedResponse,
  ApiStandardErrors,
  ApiSuccess,
} from '../../../common/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import type { PaginatedResponse } from '../../../common/interfaces';

@ApiTags('Concerts')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'concerts', version: '1' })
export class ConcertCustomerController {
  constructor(private readonly concertService: ConcertService) {}

  /**
   * List all published concerts available for booking.
   * Supports pagination with page and limit query parameters.
   * Returns basic concert information suitable for catalog display.
   */
  @Get()
  @Public()
  @ApiOperation({
    summary: 'List published concerts',
    description:
      'Returns a paginated list of all published concerts available for booking',
  })
  @ApiPaginatedResponse(GetConcertListItemDto)
  @ApiStandardErrors()
  async listConcerts(
    @Query() paginationDto: PaginationQueryDto,
  ): Promise<PaginatedResponse<GetConcertListItemDto>> {
    const page = paginationDto.page || 1;
    const limit = paginationDto.limit || 20;

    const { data: concerts, total } =
      await this.concertService.getPublishedConcerts(page, limit);

    const concertDtos: GetConcertListItemDto[] = concerts.map((concert) => ({
      id: concert.id,
      title: concert.title,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      categoryCount: concert.categories?.length || 0,
    }));

    return createPaginatedResponse(concertDtos, page, limit, total);
  }

  /**
   * Get detailed information for a single published concert.
   * Includes all ticket categories, pricing, and real-time availability.
   */
  @Get(':id')
  @Public()
  @ApiOperation({
    summary: 'Get concert details',
    description:
      'Returns detailed information about a published concert including all ticket categories and availability',
  })
  @ApiParam({
    name: 'id',
    type: 'integer',
    description: 'Concert identifier',
    example: 1,
  })
  @ApiSuccess(GetConcertDetailDto)
  @ApiStandardErrors()
  async getConcertDetail(
    @Param('id', ParseIntPipe) concertId: number,
  ): Promise<GetConcertDetailDto> {
    const concert =
      await this.concertService.getPublishedConcertDetail(concertId);

    const categoryDtos = concert.categories.map((category) => ({
      id: category.id,
      name: category.name,
      price: category.price,
      currency: category.currency,
      availableQuantity: category.inventory?.availableQuantity || 0,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    }));

    const concertDto: GetConcertDetailDto = {
      id: concert.id,
      title: concert.title,
      description: concert.description,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      categories: categoryDtos,
      createdAt: concert.createdAt,
      updatedAt: concert.updatedAt,
    };

    return concertDto;
  }
}
