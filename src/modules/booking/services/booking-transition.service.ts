import { HttpStatus, Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { BookingRepository } from '../repositories';
import {
  Booking,
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from '../entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';
import { BookingValidationService } from './booking-validation.service';
import { BookingStateService } from './booking-state.service';
import { BookingSideEffectService } from './booking-side-effect.service';
import { UpdateBookingStatusDto } from '../dto';

/**
 * BookingTransitionService handles booking status transitions.
 *
 * Responsibilities:
 * - Validate transitions
 * - Orchestrate side effects during transitions
 * - Maintain audit history
 * - Ensure transaction consistency
 */
@Injectable()
export class BookingTransitionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bookingRepository: BookingRepository,
    private readonly validationService: BookingValidationService,
    private readonly stateService: BookingStateService,
    private readonly sideEffectService: BookingSideEffectService,
  ) {}

  /**
   * Complete payment for a booking (customer action).
   * Transitions from PENDING_PAYMENT to PAID.
   * Consumes inventory and voucher, completes payment session.
   */
  async completePayment(bookingCode: string, userId: number): Promise<Booking> {
    this.validationService.validateBookingCode(bookingCode);

    return this.dataSource.transaction(async (manager) => {
      const booking = await this.bookingRepository.findBookingForUpdate(
        bookingCode,
        manager,
      );
      this.validationService.validateBookingExists(booking);
      this.validationService.validateOwnership(booking!, userId);
      this.validationService.validatePayableBooking(booking!);
      this.stateService.ensureCanBePaid(booking!.status);

      const now = new Date();
      await this.applyControlledTransition(
        manager,
        booking!,
        BookingStatus.PAID,
        now,
        'Payment completed',
      );

      const savedBooking = await this.bookingRepository.saveBooking(
        manager,
        booking!,
      );

      await this.bookingRepository.createStatusHistory(manager, {
        booking: savedBooking,
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.PAID,
        reason: 'Payment completed',
        changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
        changedById: userId,
      });

      return (
        (await this.bookingRepository.findBookingCustomerDetailByCode(
          savedBooking.bookingCode,
          manager,
        )) ?? savedBooking
      );
    });
  }

  /**
   * Cancel a booking (customer action).
   * Restores reserved inventory and releases voucher if needed.
   */
  async cancelBooking(
    bookingCode: string,
    userId: number,
    reason?: string,
  ): Promise<Booking> {
    this.validationService.validateBookingCode(bookingCode);

    return this.dataSource.transaction(async (manager) => {
      const booking = await this.bookingRepository.findBookingForUpdate(
        bookingCode,
        manager,
      );
      this.validationService.validateBookingExists(booking);
      this.validationService.validateOwnership(booking!, userId);

      const originalStatus = booking!.status;

      if (booking!.status === BookingStatus.CANCELLED) {
        return booking!;
      }

      this.validationService.validateCancellableBooking(booking!);
      this.stateService.ensureCanBeCancelled(booking!.status);

      const now = new Date();
      const transitionReason = reason || 'Cancelled by customer';
      await this.applyControlledTransition(
        manager,
        booking!,
        BookingStatus.CANCELLED,
        now,
        transitionReason,
      );

      const savedBooking = await this.bookingRepository.saveBooking(
        manager,
        booking!,
      );

      await this.bookingRepository.createStatusHistory(manager, {
        booking: savedBooking,
        fromStatus: originalStatus,
        toStatus: BookingStatus.CANCELLED,
        reason: reason || 'Cancelled by customer',
        changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
        changedById: userId,
      });

      return (
        (await this.bookingRepository.findBookingCustomerDetailByCode(
          savedBooking.bookingCode,
          manager,
        )) ?? savedBooking
      );
    });
  }

  /**
   * Process booking expiration when payment deadline is reached.
   * Automatically transitions PENDING_PAYMENT to CANCELLED.
   */
  async processExpiration(bookingCode: string): Promise<Booking | null> {
    this.validationService.validateBookingCode(bookingCode);

    return this.dataSource.transaction(async (manager) => {
      const booking = await this.bookingRepository.findBookingForUpdate(
        bookingCode,
        manager,
      );

      if (!booking) {
        return null;
      }

      if (
        booking.status === BookingStatus.PAID ||
        booking.status === BookingStatus.CANCELLED
      ) {
        return booking;
      }

      if (
        !booking.paymentDeadlineAt ||
        booking.paymentDeadlineAt > new Date() ||
        booking.status !== BookingStatus.PENDING_PAYMENT
      ) {
        return booking;
      }

      const now = new Date();
      await this.applyControlledTransition(
        manager,
        booking,
        BookingStatus.CANCELLED,
        now,
        'Reservation expired',
      );

      const savedBooking = await this.bookingRepository.saveBooking(
        manager,
        booking,
      );

      await this.bookingRepository.createStatusHistory(manager, {
        booking: savedBooking,
        fromStatus: BookingStatus.PENDING_PAYMENT,
        toStatus: BookingStatus.CANCELLED,
        reason: 'Reservation expired',
        changedByType: BookingStatusHistoryChangedByType.SYSTEM,
        changedById: null,
      });

      return (
        (await this.bookingRepository.findBookingCustomerDetailByCode(
          savedBooking.bookingCode,
          manager,
        )) ?? savedBooking
      );
    });
  }

  /**
   * Update booking status by operator (admin action).
   * Supports transitions to PAID or CANCELLED with optional reason.
   */
  async updateBookingStatusByOperator(
    bookingCode: string,
    dto: UpdateBookingStatusDto,
    operatorId: number,
  ): Promise<Booking> {
    this.validationService.validateBookingCode(bookingCode);

    return this.dataSource.transaction(async (manager) => {
      const booking = await this.bookingRepository.findBookingForUpdate(
        bookingCode,
        manager,
      );

      this.validationService.validateBookingExists(booking);

      if (dto.status === BookingStatus.PAID) {
        this.validationService.validatePayableBooking(booking!);
        this.stateService.ensureCanBePaid(booking!.status);
      } else {
        this.validationService.validateCancellableBooking(booking!);
        this.stateService.ensureCanBeCancelled(booking!.status);
      }

      const now = new Date();
      const transitionReason =
        dto.reason?.trim() || this.getOperatorTransitionReason(dto.status);
      const originalStatus = booking!.status;

      await this.applyControlledTransition(
        manager,
        booking!,
        dto.status,
        now,
        transitionReason,
      );
      const savedBooking = await this.bookingRepository.saveBooking(
        manager,
        booking!,
      );

      await this.bookingRepository.createStatusHistory(manager, {
        booking: savedBooking,
        fromStatus: originalStatus,
        toStatus: dto.status,
        reason: transitionReason,
        changedByType: BookingStatusHistoryChangedByType.OPERATOR,
        changedById: operatorId,
      });

      return (
        (await this.bookingRepository.findBookingOperatorDetailByCode(
          savedBooking.bookingCode,
          manager,
        )) ?? savedBooking
      );
    });
  }

  private getOperatorTransitionReason(status: BookingStatus): string {
    if (status === BookingStatus.PAID) {
      return 'Marked as paid by operator';
    }

    if (status === BookingStatus.CANCELLED) {
      return 'Cancelled by operator';
    }

    return 'Manual booking status update';
  }

  /**
   * Apply a controlled transition with side effects.
   * Validates the transition, executes side effects, and updates booking state.
   * Called within a transaction.
   */
  private async applyControlledTransition(
    manager: EntityManager,
    booking: Booking,
    targetStatus: BookingStatus,
    now: Date,
    reason: string,
  ): Promise<void> {
    this.stateService.validateTransition(booking.status, targetStatus);

    if (targetStatus === BookingStatus.PAID) {
      await this.sideEffectService.consumeReservedInventory(manager, booking);
      await this.sideEffectService.consumeVoucherUsage(manager, booking, now);
      await this.sideEffectService.completePaymentSessionIfPresent(
        manager,
        booking,
        now,
      );
      this.stateService.transitionToPaid(booking, now);
      return;
    }

    if (targetStatus === BookingStatus.CANCELLED) {
      await this.sideEffectService.restoreReservedInventoryIfNeeded(
        manager,
        booking,
      );
      await this.sideEffectService.releaseVoucherIfNeeded(
        manager,
        booking,
        now,
        reason,
      );
      await this.sideEffectService.expirePaymentSessionIfPresent(
        manager,
        booking,
      );
      this.stateService.transitionToCancelled(booking, now, reason);
      return;
    }

    throw new ApplicationException(
      {
        code: ErrorCode.INVALID_BOOKING_STATE,
        message: `Unsupported manual transition to ${targetStatus}`,
        details: { targetStatus },
      },
      HttpStatus.CONFLICT,
    );
  }
}
