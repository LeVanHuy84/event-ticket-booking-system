import {
  Controller,
  Post,
  Patch,
  Body,
  Param,
  ParseIntPipe,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { ConcertService } from '../services/concert.service';
import {
  CreateConcertDto,
  UpdateConcertStatusDto,
  OperationConcertResponseDto,
  CreateTicketCategoryDto,
  TicketCategoryResponseDto,
} from '../dto';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import { ApiStandardErrors, ApiSuccess } from 'src/common/swagger';

@ApiTags('Operations - Concerts')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'operations/concerts', version: '1' })
@UseGuards(RolesGuard)
export class ConcertOperationController {
  constructor(private readonly concertService: ConcertService) {}

  /**
   * Create a new concert draft.
   * Requires OPERATOR or ADMIN role.
   * New concerts start in DRAFT status and are not visible to customers until published.
   */
  @Post()
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create a concert draft',
    description:
      'Create a new concert draft. Concert will be in DRAFT status and not visible to customers until published.',
  })
  @ApiSuccess(OperationConcertResponseDto)
  @ApiStandardErrors()
  async createConcert(
    @Body() dto: CreateConcertDto,
  ): Promise<OperationConcertResponseDto> {
    const concert = await this.concertService.createConcert(dto);

    const responseDto: OperationConcertResponseDto = {
      id: concert.id,
      title: concert.title,
      description: concert.description,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      createdAt: concert.createdAt,
      updatedAt: concert.updatedAt,
    };

    return responseDto;
  }

  /**
   * Update concert status (publish a concert).
   * Requires OPERATOR or ADMIN role.
   * Currently supports publishing concerts from DRAFT to PUBLISHED status.
   */
  @Patch(':id/status')
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update concert status',
    description:
      'Publish a concert draft to make it visible to customers for booking',
  })
  @ApiParam({
    name: 'id',
    type: 'integer',
    description: 'Concert identifier',
    example: 1,
  })
  @ApiSuccess(OperationConcertResponseDto)
  @ApiStandardErrors()
  async updateConcertStatus(
    @Param('id', ParseIntPipe) concertId: number,
    @Body() dto: UpdateConcertStatusDto,
  ): Promise<OperationConcertResponseDto> {
    const concert = await this.concertService.updateConcertStatus(
      concertId,
      dto,
    );

    const responseDto: OperationConcertResponseDto = {
      id: concert.id,
      title: concert.title,
      description: concert.description,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      createdAt: concert.createdAt,
      updatedAt: concert.updatedAt,
    };

    return responseDto;
  }

  /**
   * Create a new ticket category for a concert draft.
   * Requires OPERATOR or ADMIN role.
   * Can only be added to unpublished (DRAFT) concerts.
   */
  @Post(':id/categories')
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create a ticket category for concert',
    description:
      'Add a new ticket category (e.g., VIP, Standard) to a concert draft with pricing and quantity',
  })
  @ApiParam({
    name: 'id',
    type: 'integer',
    description: 'Concert identifier',
    example: 1,
  })
  @ApiSuccess(TicketCategoryResponseDto, HttpStatus.CREATED)
  @ApiStandardErrors()
  async createCategory(
    @Param('id', ParseIntPipe) concertId: number,
    @Body() dto: CreateTicketCategoryDto,
  ): Promise<TicketCategoryResponseDto> {
    const result = await this.concertService.createCategory(concertId, dto);

    const responseDto: TicketCategoryResponseDto = {
      id: result.id,
      concertId: result.concertId,
      name: result.name,
      price: result.price,
      currency: result.currency,
      sortOrder: result.sortOrder,
      isActive: result.isActive,
      totalQuantity: result.totalQuantity,
      reservedQuantity: result.reservedQuantity,
      availableQuantity: result.availableQuantity,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };

    return responseDto;
  }
}
