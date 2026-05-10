import { HttpStatus, Injectable } from '@nestjs/common';
import { BookingRepository } from '../repositories';
import { Booking, BookingStatus } from '../entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';
import { BookingValidationService } from './booking-validation.service';
import { GetBookingsQueryDto } from '../dto';

/**
 * BookingQueryService handles all read-only booking queries.
 *
 * Responsibilities:
 * - Retrieve booking details by code
 * - Query bookings with pagination and filters
 * - Retrieve booking history
 */
@Injectable()
export class BookingQueryService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly validationService: BookingValidationService,
  ) {}

  /**
   * Get booking by code for customer (with access control).
   */
  async getBookingByCode(
    bookingCode: string,
    userId: number,
  ): Promise<Booking> {
    this.validationService.validateBookingCode(bookingCode);

    const booking =
      await this.bookingRepository.findBookingCustomerDetailByCode(bookingCode);

    this.validationService.validateBookingExists(booking);
    this.validationService.validateOwnership(booking!, userId);

    return booking!;
  }

  /**
   * Get booking by code for operator (with full details including history).
   */
  async getBookingByCodeForOperator(bookingCode: string): Promise<Booking> {
    this.validationService.validateBookingCode(bookingCode);

    const booking =
      await this.bookingRepository.findBookingOperatorDetailByCode(bookingCode);

    this.validationService.validateBookingExists(booking);
    return booking!;
  }

  /**
   * Get customer bookings with pagination.
   */
  async getCustomerBookings(
    userId: number,
    page: number,
    limit: number,
  ): Promise<{ data: Booking[]; total: number }> {
    return this.bookingRepository.findBookingsByUserWithPagination(
      userId,
      page,
      limit,
    );
  }

  /**
   * Get all bookings with pagination and optional filters.
   */
  async getAllBookings(
    query: GetBookingsQueryDto,
  ): Promise<{ data: Booking[]; total: number }> {
    return this.bookingRepository.findBookingsWithPagination({
      page: query.page || 1,
      limit: query.limit || 20,
      status: query.status,
      bookingCode: query.bookingCode,
      userId: query.userId,
    });
  }

  /**
   * Get bookings by concert and status.
   */
  async getBookingsByStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<Booking[]> {
    return this.bookingRepository.findBookingsByConcertAndStatus(
      concertId,
      status,
    );
  }

  /**
   * Count bookings by concert and status.
   */
  async countBookingsByStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<number> {
    return this.bookingRepository.countBookingsByStatus(concertId, status);
  }

  /**
   * Get booking status history.
   */
  async getStatusHistory(bookingId: number): Promise<any[]> {
    return this.bookingRepository.getStatusHistory(bookingId);
  }
}
