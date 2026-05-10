import { Injectable, HttpStatus } from '@nestjs/common';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../entities/booking-status.enum';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';

/**
 * Booking validation service.
 *
 * Responsibilities:
 * - Validate booking data integrity
 * - Check business rule invariants
 * - Provide validation helpers for booking operations
 */
@Injectable()
export class BookingValidationService {
  /**
   * Validate that booking code exists and is not empty.
   *
   * @param bookingCode - Booking code to validate
   * @throws ApplicationException if invalid
   */
  validateBookingCode(bookingCode: string): void {
    if (!bookingCode || bookingCode.trim().length === 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Booking code cannot be empty',
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * Validate that a booking exists.
   *
   * @param booking - Booking entity or null
   * @throws ApplicationException if booking not found
   */
  validateBookingExists(booking: Booking | null): void {
    if (!booking) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Booking not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }
  }

  /**
   * Validate that booking has items.
   *
   * @param booking - Booking to validate
   * @throws ApplicationException if booking has no items
   */
  validateBookingHasItems(booking: Booking): void {
    if (!booking.items || booking.items.length === 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Booking must have at least one item',
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * Validate booking amounts are consistent.
   * Subtotal = sum of line totals
   * Total = subtotal - discount
   *
   * @param booking - Booking to validate
   * @throws ApplicationException if amounts are inconsistent
   */
  validateAmounts(booking: Booking): void {
    if (!booking.items) {
      return;
    }

    // Calculate expected subtotal
    let calculatedSubtotal = 0;
    for (const item of booking.items) {
      const lineTotal =
        typeof item.lineTotal === 'string'
          ? parseFloat(item.lineTotal)
          : item.lineTotal;
      calculatedSubtotal += lineTotal;
    }

    const subtotal =
      typeof booking.subtotalAmount === 'string'
        ? parseFloat(booking.subtotalAmount)
        : booking.subtotalAmount;
    const total =
      typeof booking.totalAmount === 'string'
        ? parseFloat(booking.totalAmount)
        : booking.totalAmount;
    const discount =
      typeof booking.discountAmount === 'string'
        ? parseFloat(booking.discountAmount)
        : booking.discountAmount;

    // Allow small floating point differences
    const tolerance = 0.01;
    if (Math.abs(calculatedSubtotal - subtotal) > tolerance) {
      throw new ApplicationException(
        {
          code: ErrorCode.UNPROCESSABLE_ENTITY,
          message: 'Booking subtotal does not match items total',
          details: {
            expected: calculatedSubtotal,
            actual: subtotal,
          },
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    if (Math.abs(subtotal - discount - total) > tolerance) {
      throw new ApplicationException(
        {
          code: ErrorCode.UNPROCESSABLE_ENTITY,
          message: 'Booking total does not match subtotal minus discount',
          details: {
            subtotal,
            discount,
            total,
            expected: subtotal - discount,
          },
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  /**
   * Validate that a booking quantity is positive and within supported limits.
   */
  validateQuantity(quantity: number): void {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'quantity must be a positive integer',
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  /**
   * Validate booking is still pending payment and not expired.
   */
  validatePendingPaymentBooking(booking: Booking): void {
    if (booking.status !== BookingStatus.PENDING_PAYMENT) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Booking is not pending payment',
          details: { status: booking.status },
        },
        HttpStatus.CONFLICT,
      );
    }

    if (booking.paymentDeadlineAt && booking.paymentDeadlineAt <= new Date()) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Booking payment window has expired',
          details: { paymentDeadlineAt: booking.paymentDeadlineAt },
        },
        HttpStatus.CONFLICT,
      );
    }
  }

  /**
   * Validate booking can be cancelled through the normal customer flow.
   */
  validateCancellableBooking(booking: Booking): void {
    if (booking.status === BookingStatus.PAID) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Paid bookings cannot be cancelled through the normal flow',
          details: { status: booking.status },
        },
        HttpStatus.CONFLICT,
      );
    }
  }

  /**
   * Validate booking can be moved to paid state.
   */
  validatePayableBooking(booking: Booking): void {
    if (booking.status !== BookingStatus.PENDING_PAYMENT) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Only pending bookings can be marked as paid',
          details: { status: booking.status },
        },
        HttpStatus.CONFLICT,
      );
    }

    if (booking.paymentDeadlineAt && booking.paymentDeadlineAt < new Date()) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Booking payment deadline has passed',
          details: { paymentDeadlineAt: booking.paymentDeadlineAt },
        },
        HttpStatus.CONFLICT,
      );
    }
  }

  /**
   * Validate booking ownership.
   * Used to ensure customer can only see their own bookings.
   *
   * @param booking - Booking to check
   * @param userId - User ID making the request
   * @throws ApplicationException if user does not own booking
   */
  validateOwnership(booking: Booking, userId: number): void {
    if (booking.user?.id !== userId) {
      throw new ApplicationException(
        {
          code: ErrorCode.FORBIDDEN,
          message: 'You do not have access to this booking',
        },
        HttpStatus.FORBIDDEN,
      );
    }
  }
}
