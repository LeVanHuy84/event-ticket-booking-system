import { Injectable } from '@nestjs/common';
import { Booking, BookingStatus } from '../entities';
import {
  CreateBookingDto,
  GetBookingsQueryDto,
  UpdateBookingStatusDto,
} from '../dto';
import { BookingQueryService } from './booking-query.service';
import { BookingCreationService } from './booking-creation.service';
import { BookingTransitionService } from './booking-transition.service';
import { UserRole } from '../../../common/enums/user-role.enum';

type RequestUser = {
  id: number;
  role?: UserRole;
};

/**
 * BookingService is a thin facade that orchestrates booking operations.
 *
 * Responsibilities:
 * - Delegate query operations to BookingQueryService
 * - Delegate booking creation to BookingCreationService
 * - Delegate booking transitions to BookingTransitionService
 * - Provide a cohesive public API for controllers and workers
 */
@Injectable()
export class BookingService {
  constructor(
    private readonly queryService: BookingQueryService,
    private readonly creationService: BookingCreationService,
    private readonly transitionService: BookingTransitionService,
  ) {}

  /**
   * Get booking by code for customer (with access control).
   */
  async getBookingByCode(
    bookingCode: string,
    userId: number,
  ): Promise<Booking> {
    return this.queryService.getBookingByCode(bookingCode, userId);
  }

  /**
   * Get booking by code for operator (with full details).
   */
  async getBookingByCodeForOperator(bookingCode: string): Promise<Booking> {
    return this.queryService.getBookingByCodeForOperator(bookingCode);
  }

  /**
   * Get customer bookings with pagination.
   */
  async getCustomerBookings(
    userId: number,
    page: number,
    limit: number,
  ): Promise<{ data: Booking[]; total: number }> {
    return this.queryService.getCustomerBookings(userId, page, limit);
  }

  /**
   * Get all bookings with pagination and optional filters.
   */
  async getAllBookings(
    query: GetBookingsQueryDto,
  ): Promise<{ data: Booking[]; total: number }> {
    return this.queryService.getAllBookings(query);
  }

  /**
   * Get bookings by concert and status.
   */
  async getBookingsByStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<Booking[]> {
    return this.queryService.getBookingsByStatus(concertId, status);
  }

  /**
   * Count bookings by concert and status.
   */
  async countBookingsByStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<number> {
    return this.queryService.countBookingsByStatus(concertId, status);
  }

  /**
   * Get booking status history.
   */
  async getStatusHistory(bookingId: number): Promise<any[]> {
    return this.queryService.getStatusHistory(bookingId);
  }

  /**
   * Create a new booking with idempotency support.
   */
  async createBooking(
    dto: CreateBookingDto,
    user: RequestUser,
    idempotencyKey?: string,
  ): Promise<Booking> {
    return this.creationService.createBooking(dto, user, idempotencyKey);
  }

  /**
   * Cancel a booking (customer action).
   */
  async cancelBooking(
    bookingCode: string,
    userId: number,
    reason?: string,
  ): Promise<Booking> {
    return this.transitionService.cancelBooking(bookingCode, userId, reason);
  }

  /**
   * Complete payment for a booking (customer action).
   */
  async completePayment(bookingCode: string, userId: number): Promise<Booking> {
    return this.transitionService.completePayment(bookingCode, userId);
  }

  /**
   * Update booking status by operator (admin action).
   */
  async updateBookingStatusByOperator(
    bookingCode: string,
    dto: UpdateBookingStatusDto,
    operatorId: number,
  ): Promise<Booking> {
    return this.transitionService.updateBookingStatusByOperator(
      bookingCode,
      dto,
      operatorId,
    );
  }

  /**
   * Process booking expiration when payment deadline is reached.
   */
  async processExpiration(bookingCode: string): Promise<Booking | null> {
    return this.transitionService.processExpiration(bookingCode);
  }
}
