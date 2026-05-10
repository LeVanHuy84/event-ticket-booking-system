import { Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { BookingRepository } from '../repositories';
import { Booking, BookingStatus } from '../entities';
import { PaymentSessionStatus } from '../../payment/entities';
import { VoucherUsageStatus } from '../../voucher/entities';

/**
 * BookingSideEffectService handles side effects for booking transitions.
 *
 * Responsibilities:
 * - Inventory management (consume, restore)
 * - Voucher usage management (consume, release)
 * - Payment session state management
 */
@Injectable()
export class BookingSideEffectService {
  constructor(private readonly bookingRepository: BookingRepository) {}

  /**
   * Consume reserved inventory when a booking transitions to PAID.
   * Called within a transaction.
   */
  async consumeReservedInventory(
    manager: EntityManager,
    booking: Booking,
  ): Promise<void> {
    if (
      booking.status !== BookingStatus.PENDING_PAYMENT ||
      !booking.items?.length
    ) {
      return;
    }

    for (const item of booking.items) {
      const inventory = await this.bookingRepository.findInventoryForBooking(
        manager,
        item.ticketCategory!.id,
      );
      if (!inventory) {
        continue;
      }
      await this.bookingRepository.consumeInventory(
        manager,
        inventory,
        item.quantity,
      );
    }
  }

  /**
   * Restore reserved inventory when a booking is cancelled.
   * Called within a transaction.
   */
  async restoreReservedInventoryIfNeeded(
    manager: EntityManager,
    booking: Booking,
  ): Promise<void> {
    if (
      booking.status !== BookingStatus.PENDING_PAYMENT ||
      !booking.items?.length
    ) {
      return;
    }

    for (const item of booking.items) {
      const inventory = await this.bookingRepository.findInventoryForBooking(
        manager,
        item.ticketCategory!.id,
      );
      if (!inventory) {
        continue;
      }
      await this.bookingRepository.restoreInventory(
        manager,
        inventory,
        item.quantity,
      );
    }
  }

  /**
   * Mark a voucher usage as USED when booking transitions to PAID.
   * Called within a transaction.
   */
  async consumeVoucherUsage(
    manager: EntityManager,
    booking: Booking,
    now: Date,
  ): Promise<void> {
    const voucherUsage =
      await this.bookingRepository.findVoucherUsageForBooking(
        manager,
        booking.id,
      );

    if (!voucherUsage || voucherUsage.status !== VoucherUsageStatus.ACTIVE) {
      return;
    }

    await this.bookingRepository.markVoucherUsageUsed(
      manager,
      voucherUsage,
      now,
    );
  }

  /**
   * Release a voucher usage when booking is cancelled.
   * Called within a transaction.
   */
  async releaseVoucherIfNeeded(
    manager: EntityManager,
    booking: Booking,
    now: Date,
    reason: string,
  ): Promise<void> {
    const voucherUsage =
      await this.bookingRepository.findVoucherUsageForBooking(
        manager,
        booking.id,
      );

    if (!voucherUsage || voucherUsage.status !== VoucherUsageStatus.ACTIVE) {
      return;
    }

    await this.bookingRepository.releaseVoucherUsage(
      manager,
      voucherUsage,
      now,
      reason,
    );
  }

  /**
   * Mark payment session as COMPLETED when booking transitions to PAID.
   * Called within a transaction.
   */
  async completePaymentSessionIfPresent(
    manager: EntityManager,
    booking: Booking,
    now: Date,
  ): Promise<void> {
    const paymentSession =
      await this.bookingRepository.findPaymentSessionForBooking(
        manager,
        booking.id,
      );

    if (
      !paymentSession ||
      paymentSession.status === PaymentSessionStatus.COMPLETED
    ) {
      return;
    }

    await this.bookingRepository.markPaymentSessionCompleted(
      manager,
      paymentSession,
      now,
    );
  }

  /**
   * Mark payment session as EXPIRED when booking is cancelled.
   * Called within a transaction.
   */
  async expirePaymentSessionIfPresent(
    manager: EntityManager,
    booking: Booking,
  ): Promise<void> {
    const paymentSession =
      await this.bookingRepository.findPaymentSessionForBooking(
        manager,
        booking.id,
      );

    if (
      !paymentSession ||
      paymentSession.status === PaymentSessionStatus.EXPIRED
    ) {
      return;
    }

    await this.bookingRepository.markPaymentSessionExpired(
      manager,
      paymentSession,
    );
  }
}
