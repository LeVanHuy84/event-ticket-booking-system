import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  HttpCode,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
  ApiHeader,
} from '@nestjs/swagger';
import { BookingService } from '../services/booking.service';
import {
  BookingCodeParamDto,
  CancelBookingDto,
  CreateBookingDto,
  GetBookingDetailDto,
} from '../dto';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { ApiStandardErrors, ApiSuccess } from '../../../common/swagger';
import { BookingMapper } from '../mappers';
import type { AuthenticatedUser } from '../../auth/interfaces/authenticated-user.interface';

/**
 * Customer booking endpoints.
 * Allow customers to view their booking details.
 */
@ApiTags('Bookings')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'bookings', version: '1' })
export class BookingCustomerController {
  constructor(
    private readonly bookingService: BookingService,
    private readonly bookingMapper: BookingMapper,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create booking',
    description:
      'Create a booking, reserve inventory, apply voucher usage if present, and schedule expiration.',
  })
  @ApiBody({ type: CreateBookingDto })
  @ApiHeader({
    name: 'idempotency-key',
    required: false,
    description:
      'Optional idempotency key to prevent duplicate booking creation',
  })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async createBooking(
    @Body() dto: CreateBookingDto,
    @CurrentUser() user: AuthenticatedUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.createBooking(
      dto,
      user,
      idempotencyKey,
    );

    return this.bookingMapper.toDetailDto(booking);
  }

  /**
   * Get booking details by booking code.
   * Customer can view their own booking including status, items, and pricing.
   */
  @Get(':bookingCode')
  @ApiOperation({
    summary: 'Get booking details',
    description:
      'Retrieve detailed information about a booking by its booking code. ' +
      'Customer can only view their own bookings.',
  })
  @ApiParam({
    name: 'bookingCode',
    type: 'string',
    description: 'Unique booking code (e.g., BK20260510001)',
    example: 'BK20260510001',
  })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async getBooking(
    @Param() params: BookingCodeParamDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.getBookingByCode(
      params.bookingCode,
      user.id,
    );

    return this.bookingMapper.toDetailDto(booking);
  }

  @Post(':bookingCode/cancel')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Cancel booking',
    description: 'Cancel an unpaid booking and restore reserved resources.',
  })
  @ApiParam({
    name: 'bookingCode',
    type: 'string',
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  @ApiBody({ type: CancelBookingDto })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async cancelBooking(
    @Param() params: BookingCodeParamDto,
    @Body() dto: CancelBookingDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.cancelBooking(
      params.bookingCode,
      user.id,
      dto.reason,
    );

    return this.bookingMapper.toDetailDto(booking);
  }

  @Post(':bookingCode/pay')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Complete booking payment',
    description:
      'Mark a pending booking as paid in the local assignment flow. No external gateway is involved.',
  })
  @ApiParam({
    name: 'bookingCode',
    type: 'string',
    description: 'Unique booking code',
    example: 'BK20260510001',
  })
  @ApiSuccess(GetBookingDetailDto)
  @ApiStandardErrors()
  async payBooking(
    @Param() params: BookingCodeParamDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<GetBookingDetailDto> {
    const booking = await this.bookingService.completePayment(
      params.bookingCode,
      user.id,
    );

    return this.bookingMapper.toDetailDto(booking);
  }
}
