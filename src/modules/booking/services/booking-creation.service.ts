import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager, QueryFailedError } from 'typeorm';
import { BookingRepository } from '../repositories';
import {
  Booking,
  BookingStatus,
  BookingStatusHistoryChangedByType,
} from '../entities';
import { PaymentSessionStatus } from '../../payment/entities';
import { VoucherUsageStatus } from '../../voucher/entities';
import { ConcertSaleStatus } from '../../concert/entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';
import { BookingValidationService } from './booking-validation.service';
import { BookingStateService } from './booking-state.service';
import { BookingInfrastructureService } from './booking-infrastructure.service';
import { CreateBookingDto } from '../dto';

type RequestUser = {
  id: number;
  role?: any;
};

/**
 * BookingCreationService handles the complete booking creation workflow.
 *
 * Responsibilities:
 * - Validate creation requests
 * - Handle idempotency
 * - Validate inventory and voucher availability
 * - Create booking and related entities
 * - Schedule expiration jobs
 * - Manage idempotency cache
 */
@Injectable()
export class BookingCreationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly bookingRepository: BookingRepository,
    private readonly validationService: BookingValidationService,
    private readonly stateService: BookingStateService,
    private readonly infrastructureService: BookingInfrastructureService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Create a new booking with idempotency support.
   * Reserves inventory, applies voucher if present, creates payment session, and schedules expiration.
   */
  async createBooking(
    dto: CreateBookingDto,
    user: RequestUser,
    idempotencyKey?: string,
  ): Promise<Booking> {
    this.validationService.validateQuantity(dto.quantity);

    const normalizedIdempotencyKey =
      this.normalizeIdempotencyKey(idempotencyKey);

    // Check for cached idempotency result
    if (normalizedIdempotencyKey) {
      const cachedBookingCode =
        await this.infrastructureService.getCachedBookingCode(
          normalizedIdempotencyKey,
        );
      if (cachedBookingCode) {
        const cachedBooking =
          await this.bookingRepository.findBookingCustomerDetailByCode(
            cachedBookingCode,
          );
        if (cachedBooking) {
          return cachedBooking;
        }
      }
    }

    try {
      const booking = await this.dataSource.transaction(async (manager) => {
        // Check for duplicate idempotency key in DB
        if (normalizedIdempotencyKey) {
          const existing =
            await this.bookingRepository.findBookingByIdempotencyKey(
              normalizedIdempotencyKey,
              manager,
            );
          if (existing) {
            const reloaded =
              await this.bookingRepository.findBookingCustomerDetailByCode(
                existing.bookingCode,
                manager,
              );
            return reloaded ?? existing;
          }
        }

        const now = new Date();

        // Validate and retrieve inventory
        const inventory = await this.validateAndGetInventory(
          manager,
          dto.ticketCategoryId,
          dto.concertId,
          dto.quantity,
        );

        // Validate and retrieve voucher if provided
        const voucher = dto.voucherCode
          ? await this.validateAndGetVoucher(manager, dto.voucherCode, user.id)
          : null;

        // Calculate amounts
        const amounts = this.calculateAmounts(
          inventory.ticketCategory.price,
          voucher,
          dto.quantity,
        );

        // Create booking and related entities
        const savedBooking = await this.createBookingWithItems(
          manager,
          dto,
          user,
          inventory,
          now,
          normalizedIdempotencyKey,
          amounts,
        );

        // Create voucher usage if applicable
        if (voucher) {
          await this.bookingRepository.createVoucherUsage(manager, {
            voucher,
            user: { id: user.id } as any,
            booking: savedBooking,
            status: VoucherUsageStatus.ACTIVE,
            reservedAt: now,
            usedAt: null,
            releasedAt: null,
            releaseReason: null,
          });
        }

        // Transition to PENDING_PAYMENT and create payment session
        const pendingTransition = this.stateService.getTransitionMetadata(
          BookingStatus.RECEIVED,
          BookingStatus.PENDING_PAYMENT,
        );

        this.stateService.transitionToPendingPayment(
          savedBooking,
          now,
          new Date(
            now.getTime() +
              this.infrastructureService.getReservationTimeoutMinutes() *
                60 *
                1000,
          ),
        );

        const finalBooking = await this.bookingRepository.saveBooking(
          manager,
          savedBooking,
        );

        await this.bookingRepository.createStatusHistory(manager, {
          booking: finalBooking,
          fromStatus: BookingStatus.RECEIVED,
          toStatus: BookingStatus.PENDING_PAYMENT,
          reason: pendingTransition.defaultReason,
          changedByType: BookingStatusHistoryChangedByType.CUSTOMER,
          changedById: user.id,
        });

        await this.bookingRepository.createPaymentSession(manager, {
          booking: finalBooking,
          status: PaymentSessionStatus.PENDING,
          startedAt: now,
          completedAt: null,
        });

        const reloaded =
          await this.bookingRepository.findBookingCustomerDetailByCode(
            finalBooking.bookingCode,
            manager,
          );
        return reloaded ?? finalBooking;
      });

      // Cache idempotency result (best effort)
      if (normalizedIdempotencyKey) {
        await this.infrastructureService.cacheIdempotencyResult(
          normalizedIdempotencyKey,
          booking.bookingCode,
        );
      }

      // Schedule expiration job (best effort)
      if (
        booking.status === BookingStatus.PENDING_PAYMENT &&
        booking.paymentDeadlineAt
      ) {
        await this.infrastructureService.scheduleExpirationJob(
          booking.bookingCode,
          booking.paymentDeadlineAt,
        );
      }

      return booking;
    } catch (error) {
      // Handle unique constraint violation on idempotency key
      if (
        normalizedIdempotencyKey &&
        error instanceof QueryFailedError &&
        this.infrastructureService.isUniqueViolation(error)
      ) {
        const existing =
          await this.bookingRepository.findBookingByIdempotencyKey(
            normalizedIdempotencyKey,
          );
        if (existing) {
          const booking =
            await this.bookingRepository.findBookingCustomerDetailByCode(
              existing.bookingCode,
            );
          if (booking) {
            return booking;
          }
        }
      }

      throw error;
    }
  }

  private normalizeIdempotencyKey(value?: string): string | null {
    if (!value) return null;
    const normalized = value.trim();
    return normalized.length > 0 ? normalized : null;
  }

  private formatMoney(value: number): string {
    return value.toFixed(2);
  }

  private parseMoney(value: string | number): number {
    return typeof value === 'number' ? value : Number(value);
  }

  private generateBookingCode(now: Date): string {
    const stamp = now
      .toISOString()
      .replace(/[-:.TZ]/g, '')
      .slice(0, 14);
    const suffix = Math.random().toString(36).slice(2, 8).toUpperCase();
    return `BK-${stamp}-${suffix}`;
  }

  /**
   * Validate and retrieve inventory with all related entities.
   * Verifies inventory is available and belongs to the requested concert.
   */
  private async validateAndGetInventory(
    manager: EntityManager,
    ticketCategoryId: number,
    concertId: number,
    requestedQuantity: number,
  ) {
    const inventory = await this.bookingRepository.findInventoryForBooking(
      manager,
      ticketCategoryId,
    );

    if (
      !inventory ||
      !inventory.ticketCategory ||
      !inventory.ticketCategory.concert
    ) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Ticket category not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    if (inventory.ticketCategory.concert.id !== concertId) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Ticket category does not belong to the requested concert',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    if (!inventory.ticketCategory.isActive) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_BOOKING_STATE,
          message: 'Ticket category is not active',
        },
        HttpStatus.CONFLICT,
      );
    }

    if (
      inventory.ticketCategory.concert.saleStatus !==
      ConcertSaleStatus.PUBLISHED
    ) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Concert is not available for booking',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    if (inventory.availableQuantity < requestedQuantity) {
      throw new ApplicationException(
        {
          code: ErrorCode.INSUFFICIENT_INVENTORY,
          message: 'Not enough inventory available',
          details: {
            availableQuantity: inventory.availableQuantity,
            requestedQuantity,
          },
        },
        HttpStatus.CONFLICT,
      );
    }

    return inventory;
  }

  /**
   * Validate and retrieve voucher with quota checks.
   * Verifies voucher is active, within its time window, and has available quota.
   */
  private async validateAndGetVoucher(
    manager: EntityManager,
    voucherCode: string,
    userId: number,
  ) {
    const voucher = await this.bookingRepository.findVoucherByCodeForUpdate(
      manager,
      voucherCode,
    );

    if (!voucher) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher not found',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const now = new Date();

    if (!voucher.isActive || voucher.startsAt > now || voucher.endsAt < now) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher is inactive or outside its valid window',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const consumedUsage =
      await this.bookingRepository.countVoucherUsagesForQuota(
        manager,
        voucher.id,
      );
    if (voucher.usageQuota - consumedUsage <= 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher has reached its usage limit',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    const userUsageCount =
      await this.bookingRepository.countVoucherUsagesForUser(
        manager,
        voucher.id,
        userId,
      );
    if (userUsageCount >= voucher.perUserLimit) {
      throw new ApplicationException(
        {
          code: ErrorCode.INVALID_VOUCHER,
          message: 'Voucher usage limit for user has been reached',
        },
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }

    return voucher;
  }

  /**
   * Calculate booking amounts (subtotal, discount, total).
   */
  private calculateAmounts(
    ticketPrice: string | number,
    voucher: any | null,
    quantity: number,
  ) {
    const subtotalAmount = this.parseMoney(ticketPrice) * quantity;
    const discountAmount = voucher
      ? Math.min(this.parseMoney(voucher.discountValue), subtotalAmount)
      : 0;
    const totalAmount = subtotalAmount - discountAmount;

    return {
      subtotalAmount,
      discountAmount,
      totalAmount,
    };
  }

  /**
   * Create booking, reserve inventory, and create booking items.
   * Called within a transaction.
   */
  private async createBookingWithItems(
    manager: EntityManager,
    dto: CreateBookingDto,
    user: RequestUser,
    inventory: any,
    now: Date,
    normalizedIdempotencyKey: string | null,
    amounts: {
      subtotalAmount: number;
      discountAmount: number;
      totalAmount: number;
    },
  ) {
    // Reserve inventory
    await this.bookingRepository.reserveInventory(
      manager,
      inventory,
      dto.quantity,
    );

    // Create booking
    const bookingCode = this.generateBookingCode(now);
    const booking = await this.bookingRepository.createBooking(manager, {
      bookingCode,
      user: { id: user.id } as any,
      concert: inventory.ticketCategory.concert,
      status: BookingStatus.RECEIVED,
      idempotencyKey: normalizedIdempotencyKey,
      subtotalAmount: this.formatMoney(amounts.subtotalAmount),
      discountAmount: this.formatMoney(amounts.discountAmount),
      totalAmount: this.formatMoney(amounts.totalAmount),
    });

    // Create booking items
    await this.bookingRepository.createBookingItems(manager, [
      {
        booking,
        ticketCategory: inventory.ticketCategory,
        quantity: dto.quantity,
        unitPrice: this.formatMoney(
          this.parseMoney(inventory.ticketCategory.price),
        ),
        lineTotal: this.formatMoney(amounts.subtotalAmount),
      },
    ]);

    return booking;
  }
}
