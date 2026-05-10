import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { BookingService } from '../services/booking.service';
import {
  GetBookingDetailDto,
  GetBookingListItemDto,
  UpdateBookingStatusDto,
} from '../dto';
import { BookingCodeParamDto, GetBookingsQueryDto } from '../dto';
import {
  ApiPaginatedResponse,
  ApiStandardErrors,
  ApiSuccess,
} from '../../../common/swagger';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import { createPaginatedResponse } from '../../../common/responses';
import type { PaginatedResponse } from '../../../common/interfaces';
import { BookingMapper } from '../mappers';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';

/**
 * Operator booking management endpoints.
 * Allow operators to review and filter bookings.
 */
@ApiTags('Operations - Bookings')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'operations/bookings', version: '1' })
@UseGuards(RolesGuard)
export class BookingOperationController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly bookingMapper: BookingMapper,
  ) {}

  /**
   * List bookings with pagination and optional status filter.
   * Only accessible to OPERATOR and ADMIN roles.
   */
  @Get()
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'List bookings',
    description:
      'Retrieve a paginated list of all bookings. ' +
      'Supports filtering by status. Only OPERATOR and ADMIN can access.',
  })
  @ApiPaginatedResponse(GetBookingListItemDto)
  @ApiStandardErrors()
  async listBookings(
    @Query() query: GetBookingsQueryDto,
  ): Promise<PaginatedResponse<GetBookingListItemDto>> {
    const page = query.page || 1;
    const limit = query.limit || 20;

    const { data: bookings, total } =
      await this.bookingService.getAllBookings(query);

    const bookingDtos: GetBookingListItemDto[] = bookings.map((booking) =>
      this.bookingMapper.toListItemDto(booking),
    );

    return createPaginatedResponse(bookingDtos, page, limit, total);
  }

  /**
   * Get detailed booking information by booking code.
   * Only accessible to OPERATOR and ADMIN roles.
   */
  @Get(':bookingCode')
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Get booking detail',
    description:
      'Retrieve detailed information about a specific booking. ' +
      'Includes all line items and status history.',
  })
  @ApiParam({
    name: 'bookingCode',
    type: 'string',
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async getBookingDetail(
    @Param() params: BookingCodeParamDto,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.getBookingByCodeForOperator(
      params.bookingCode,
    );

    return this.bookingMapper.toDetailDto(booking);
  }

  @Post(':bookingCode/status')
  @HttpCode(200)
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Manually update booking status',
    description:
      'Apply a controlled manual transition to a booking and record the audit trail.',
  })
  @ApiParam({
    name: 'bookingCode',
    type: 'string',
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  @ApiBody({ type: UpdateBookingStatusDto })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async updateBookingStatus(
    @Param() params: BookingCodeParamDto,
    @Body() dto: UpdateBookingStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.updateBookingStatusByOperator(
      params.bookingCode,
      dto,
      user.id,
    );

    return this.bookingMapper.toDetailDto(booking);
  }
}
