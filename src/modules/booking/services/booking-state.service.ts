import { Injectable, HttpStatus } from '@nestjs/common';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../entities/booking-status.enum';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';

export type BookingTransitionMetadata = {
  fromStatus: BookingStatus;
  toStatus: BookingStatus;
  defaultReason: string;
  isTerminal: boolean;
  reservesInventory: boolean;
  consumesInventory: boolean;
  restoresInventory: boolean;
  consumesVoucher: boolean;
  releasesVoucher: boolean;
};

/**
 * Booking state service manages booking state transitions and validation.
 *
 * Responsibilities:
 * - Validate allowed state transitions
 * - Prevent invalid transitions
 * - Provide helper methods for state checks
 * - Enforce booking lifecycle rules
 */
@Injectable()
export class BookingStateService {
  private readonly allowedTransitions: Record<BookingStatus, BookingStatus[]> =
    {
      [BookingStatus.RECEIVED]: [
        BookingStatus.PENDING_PAYMENT,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.PENDING_PAYMENT]: [
        BookingStatus.PAID,
        BookingStatus.CANCELLED,
      ],
      [BookingStatus.PAID]: [],
      [BookingStatus.CANCELLED]: [],
    };

  private readonly transitionMetadata: Record<
    BookingStatus,
    Partial<
      Record<
        BookingStatus,
        Omit<BookingTransitionMetadata, 'fromStatus' | 'toStatus'>
      >
    >
  > = {
    [BookingStatus.RECEIVED]: {
      [BookingStatus.PENDING_PAYMENT]: {
        defaultReason: 'Inventory reservation completed',
        isTerminal: false,
        reservesInventory: true,
        consumesInventory: false,
        restoresInventory: false,
        consumesVoucher: false,
        releasesVoucher: false,
      },
      [BookingStatus.CANCELLED]: {
        defaultReason: 'Booking cancelled',
        isTerminal: true,
        reservesInventory: false,
        consumesInventory: false,
        restoresInventory: false,
        consumesVoucher: false,
        releasesVoucher: false,
      },
    },
    [BookingStatus.PENDING_PAYMENT]: {
      [BookingStatus.PAID]: {
        defaultReason: 'Payment completed',
        isTerminal: true,
        reservesInventory: false,
        consumesInventory: true,
        restoresInventory: false,
        consumesVoucher: true,
        releasesVoucher: false,
      },
      [BookingStatus.CANCELLED]: {
        defaultReason: 'Reservation cancelled',
        isTerminal: true,
        reservesInventory: false,
        consumesInventory: false,
        restoresInventory: true,
        consumesVoucher: false,
        releasesVoucher: true,
      },
    },
    [BookingStatus.PAID]: {},
    [BookingStatus.CANCELLED]: {},
  };

  /**
   * Validate that a state transition is allowed.
   *
   * @param fromStatus - Current booking status
   * @param toStatus - Desired next status
   * @throws ApplicationException if transition is invalid
   */
  validateTransition(fromStatus: BookingStatus, toStatus: BookingStatus): void {
    const allowed = this.allowedTransitions[fromStatus] || [];

    if (!allowed.includes(toStatus)) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: `Cannot transition booking from ${fromStatus} to ${toStatus}`,
          details: {
            fromStatus,
            toStatus,
            allowedTransitions: allowed,
          },
        },
        HttpStatus.CONFLICT,
      );
    }
  }

  getTransitionMetadata(
    fromStatus: BookingStatus,
    toStatus: BookingStatus,
  ): BookingTransitionMetadata {
    this.validateTransition(fromStatus, toStatus);

    const metadata = this.transitionMetadata[fromStatus]?.[toStatus];
    if (!metadata) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: `No transition metadata found for ${fromStatus} to ${toStatus}`,
          details: { fromStatus, toStatus },
        },
        HttpStatus.CONFLICT,
      );
    }

    return {
      fromStatus,
      toStatus,
      ...metadata,
    };
  }

  /**
   * Check if a booking can be transitioned to a specific status.
   *
   * @param currentStatus - Current booking status
   * @param targetStatus - Desired next status
   * @returns True if transition is allowed, false otherwise
   */
  canTransitionTo(
    currentStatus: BookingStatus,
    targetStatus: BookingStatus,
  ): boolean {
    const allowed = this.allowedTransitions[currentStatus] || [];
    return allowed.includes(targetStatus);
  }

  /**
   * Check if booking is in a mutable state.
   * Mutable states are those where booking can still be modified.
   *
   * @param status - Booking status
   * @returns True if booking can be modified, false if terminal
   */
  isMutable(status: BookingStatus): boolean {
    return (
      status === BookingStatus.RECEIVED ||
      status === BookingStatus.PENDING_PAYMENT
    );
  }

  /**
   * Check if booking is in a final (immutable) state.
   * Final states: PAID or CANCELLED
   *
   * @param status - Booking status
   * @returns True if booking is final, false otherwise
   */
  isFinal(status: BookingStatus): boolean {
    return status === BookingStatus.PAID || status === BookingStatus.CANCELLED;
  }

  /**
   * Check if booking is awaiting payment.
   *
   * @param status - Booking status
   * @returns True if booking is pending payment
   */
  isPendingPayment(status: BookingStatus): boolean {
    return status === BookingStatus.PENDING_PAYMENT;
  }

  /**
   * Check if booking is paid.
   *
   * @param status - Booking status
   * @returns True if booking is paid
   */
  isPaid(status: BookingStatus): boolean {
    return status === BookingStatus.PAID;
  }

  /**
   * Ensure booking is in a mutable state.
   * Throws exception if booking is in a final/terminal state.
   *
   * @param status - Booking status
   * @throws ApplicationException if booking is immutable
   */
  ensureMutable(status: BookingStatus): void {
    if (!this.isMutable(status)) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: `Cannot modify booking in ${status} state`,
          details: { status },
        },
        HttpStatus.CONFLICT,
      );
    }
  }

  /**
   * Alias for mutable-state validation used by workflow methods.
   */
  ensureBookingIsMutable(status: BookingStatus): void {
    this.ensureMutable(status);
  }

  /**
   * Ensure a booking can move to PAID from its current state.
   */
  ensureCanBePaid(status: BookingStatus): void {
    this.validateTransition(status, BookingStatus.PAID);
  }

  /**
   * Ensure a booking can move to CANCELLED from its current state.
   */
  ensureCanBeCancelled(status: BookingStatus): void {
    this.validateTransition(status, BookingStatus.CANCELLED);
  }

  /**
   * Get all allowed transitions from a given status.
   *
   * @param status - Current booking status
   * @returns Array of allowed next states
   */
  getAllowedTransitions(status: BookingStatus): BookingStatus[] {
    return this.allowedTransitions[status] || [];
  }

  transitionToPendingPayment(
    booking: Booking,
    reservedAt: Date,
    paymentDeadlineAt: Date,
  ): Booking {
    this.validateTransition(booking.status, BookingStatus.PENDING_PAYMENT);

    booking.status = BookingStatus.PENDING_PAYMENT;
    booking.reservedAt = reservedAt;
    booking.paymentDeadlineAt = paymentDeadlineAt;
    booking.paidAt = null;
    booking.cancelledAt = null;
    booking.cancelReason = null;

    return booking;
  }

  transitionToPaid(booking: Booking, paidAt: Date): Booking {
    this.validateTransition(booking.status, BookingStatus.PAID);

    booking.status = BookingStatus.PAID;
    booking.paidAt = paidAt;
    booking.cancelledAt = null;
    booking.cancelReason = null;

    return booking;
  }

  transitionToCancelled(
    booking: Booking,
    cancelledAt: Date,
    reason?: string | null,
  ): Booking {
    this.validateTransition(booking.status, BookingStatus.CANCELLED);

    booking.status = BookingStatus.CANCELLED;
    booking.cancelledAt = cancelledAt;
    booking.cancelReason = reason ?? null;
    booking.paidAt = null;
    booking.paymentDeadlineAt = null;

    return booking;
  }
}
