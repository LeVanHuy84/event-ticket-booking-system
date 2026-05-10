import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, EntityManager, In } from 'typeorm';
import {
  Booking,
  BookingItem,
  BookingStatus,
  BookingStatusHistory,
} from '../entities';
import { TicketInventory } from '../../concert/entities';
import {
  Voucher,
  VoucherUsage,
  VoucherUsageStatus,
} from '../../voucher/entities';
import { PaymentSession, PaymentSessionStatus } from '../../payment/entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';

@Injectable()
export class BookingRepository {
  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepo: Repository<Booking>,
    @InjectRepository(BookingItem)
    private readonly bookingItemRepo: Repository<BookingItem>,
    @InjectRepository(BookingStatusHistory)
    private readonly statusHistoryRepo: Repository<BookingStatusHistory>,
    @InjectRepository(TicketInventory)
    private readonly inventoryRepo: Repository<TicketInventory>,
    @InjectRepository(Voucher)
    private readonly voucherRepo: Repository<Voucher>,
    @InjectRepository(VoucherUsage)
    private readonly voucherUsageRepo: Repository<VoucherUsage>,
    @InjectRepository(PaymentSession)
    private readonly paymentSessionRepo: Repository<PaymentSession>,
  ) {}

  private getBookingRepo(manager?: EntityManager): Repository<Booking> {
    return manager ? manager.getRepository(Booking) : this.bookingRepo;
  }

  private getBookingItemRepo(manager?: EntityManager): Repository<BookingItem> {
    return manager ? manager.getRepository(BookingItem) : this.bookingItemRepo;
  }

  private getHistoryRepo(
    manager?: EntityManager,
  ): Repository<BookingStatusHistory> {
    return manager
      ? manager.getRepository(BookingStatusHistory)
      : this.statusHistoryRepo;
  }

  private getInventoryRepo(
    manager?: EntityManager,
  ): Repository<TicketInventory> {
    return manager
      ? manager.getRepository(TicketInventory)
      : this.inventoryRepo;
  }

  private getVoucherRepo(manager?: EntityManager): Repository<Voucher> {
    return manager ? manager.getRepository(Voucher) : this.voucherRepo;
  }

  private getVoucherUsageRepo(
    manager?: EntityManager,
  ): Repository<VoucherUsage> {
    return manager
      ? manager.getRepository(VoucherUsage)
      : this.voucherUsageRepo;
  }

  private getPaymentSessionRepo(
    manager?: EntityManager,
  ): Repository<PaymentSession> {
    return manager
      ? manager.getRepository(PaymentSession)
      : this.paymentSessionRepo;
  }

  async findBookingCustomerDetailByCode(
    bookingCode: string,
    manager?: EntityManager,
  ): Promise<Booking | null> {
    return this.getBookingRepo(manager).findOne({
      where: { bookingCode },
      relations: [
        'items',
        'items.ticketCategory',
        'concert',
        'user',
        'voucherUsages',
        'voucherUsages.voucher',
        'paymentSession',
      ],
      order: {
        items: { id: 'ASC' },
      },
    });
  }

  async findBookingOperatorDetailByCode(
    bookingCode: string,
    manager?: EntityManager,
  ): Promise<Booking | null> {
    return this.getBookingRepo(manager).findOne({
      where: { bookingCode },
      relations: [
        'items',
        'items.ticketCategory',
        'concert',
        'user',
        'statusHistory',
        'voucherUsages',
        'voucherUsages.voucher',
        'paymentSession',
      ],
      order: {
        items: { id: 'ASC' },
        statusHistory: { createdAt: 'ASC' },
      },
    });
  }

  async findBookingByCodeWithDetails(
    bookingCode: string,
    manager?: EntityManager,
  ): Promise<Booking | null> {
    return this.findBookingOperatorDetailByCode(bookingCode, manager);
  }

  async findBookingByCode(
    bookingCode: string,
    manager?: EntityManager,
  ): Promise<Booking | null> {
    return this.getBookingRepo(manager).findOne({
      where: { bookingCode },
    });
  }

  async findBookingByIdempotencyKey(
    idempotencyKey: string,
    manager?: EntityManager,
  ): Promise<Booking | null> {
    return this.getBookingRepo(manager).findOne({
      where: { idempotencyKey },
    });
  }

  async findBookingForUpdate(
    bookingCode: string,
    manager: EntityManager,
  ): Promise<Booking | null> {
    return this.getBookingRepo(manager)
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.items', 'items')
      .leftJoinAndSelect('items.ticketCategory', 'ticketCategory')
      .leftJoinAndSelect('booking.user', 'user')
      .leftJoinAndSelect('booking.voucherUsages', 'voucherUsages')
      .leftJoinAndSelect('voucherUsages.voucher', 'voucher')
      .leftJoinAndSelect('booking.paymentSession', 'paymentSession')
      .where('booking.bookingCode = :bookingCode', { bookingCode })
      .orderBy('items.id', 'ASC')
      .setLock('pessimistic_write', undefined, ['booking'])
      .getOne();
  }

  async findBookingsWithPagination(options: {
    page: number;
    limit: number;
    status?: BookingStatus;
    bookingCode?: string;
    userId?: number;
  }): Promise<{ data: Booking[]; total: number }> {
    const query = this.bookingRepo
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.user', 'user')
      .leftJoinAndSelect('booking.concert', 'concert')
      .orderBy('booking.createdAt', 'DESC')
      .skip((options.page - 1) * options.limit)
      .take(options.limit);

    if (options.status) {
      query.andWhere('booking.status = :status', { status: options.status });
    }

    if (options.bookingCode) {
      query.andWhere('booking.bookingCode = :bookingCode', {
        bookingCode: options.bookingCode,
      });
    }

    if (options.userId) {
      query.andWhere('user.id = :userId', { userId: options.userId });
    }

    const [data, total] = await query.getManyAndCount();
    return { data, total };
  }

  async findBookingsByUserWithPagination(
    userId: number,
    page: number,
    limit: number,
  ): Promise<{ data: Booking[]; total: number }> {
    return this.findBookingsWithPagination({ page, limit, userId });
  }

  async findBookingsByConcertAndStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<Booking[]> {
    return this.bookingRepo.find({
      where: { concert: { id: concertId }, status },
      relations: ['items'],
    });
  }

  async countBookingsByStatus(
    concertId: number,
    status: BookingStatus,
  ): Promise<number> {
    return this.bookingRepo.count({
      where: { concert: { id: concertId }, status },
    });
  }

  async findBookingItems(bookingId: number): Promise<BookingItem[]> {
    return this.bookingItemRepo.find({
      where: { booking: { id: bookingId } },
      relations: ['ticketCategory'],
    });
  }

  async findInventoryForBooking(
    manager: EntityManager,
    ticketCategoryId: number,
  ): Promise<TicketInventory | null> {
    return this.getInventoryRepo(manager)
      .createQueryBuilder('inventory')
      .innerJoinAndSelect('inventory.ticketCategory', 'ticketCategory')
      .innerJoinAndSelect('ticketCategory.concert', 'concert')
      .where('ticketCategory.id = :ticketCategoryId', {
        ticketCategoryId,
      })
      .setLock('pessimistic_write')
      .getOne();
  }

  async saveInventory(
    manager: EntityManager,
    inventory: TicketInventory,
  ): Promise<TicketInventory> {
    this.assertInventoryState(inventory);
    return this.getInventoryRepo(manager).save(inventory);
  }

  async findVoucherByCodeForUpdate(
    manager: EntityManager,
    code: string,
  ): Promise<Voucher | null> {
    return this.getVoucherRepo(manager)
      .createQueryBuilder('voucher')
      .where('voucher.code = :code', { code })
      .setLock('pessimistic_write')
      .getOne();
  }

  async countVoucherUsagesForQuota(
    manager: EntityManager,
    voucherId: number,
  ): Promise<number> {
    return this.getVoucherUsageRepo(manager).count({
      where: {
        voucher: { id: voucherId },
        status: In([VoucherUsageStatus.ACTIVE, VoucherUsageStatus.USED]),
      },
    });
  }

  async countVoucherUsagesForUser(
    manager: EntityManager,
    voucherId: number,
    userId: number,
  ): Promise<number> {
    return this.getVoucherUsageRepo(manager).count({
      where: {
        voucher: { id: voucherId },
        user: { id: userId },
        status: In([VoucherUsageStatus.ACTIVE, VoucherUsageStatus.USED]),
      },
    });
  }

  async createBooking(
    manager: EntityManager,
    booking: Partial<Booking>,
  ): Promise<Booking> {
    return this.getBookingRepo(manager).save(
      this.getBookingRepo(manager).create(booking),
    );
  }

  async saveBooking(
    manager: EntityManager,
    booking: Booking,
  ): Promise<Booking> {
    return this.getBookingRepo(manager).save(booking);
  }

  async createBookingItems(
    manager: EntityManager,
    items: Partial<BookingItem>[],
  ): Promise<BookingItem[]> {
    return this.getBookingItemRepo(manager).save(
      items.map((item) => this.getBookingItemRepo(manager).create(item)),
    );
  }

  async createStatusHistory(
    manager: EntityManager,
    history: Partial<BookingStatusHistory>,
  ): Promise<BookingStatusHistory> {
    return this.getHistoryRepo(manager).save(
      this.getHistoryRepo(manager).create(history),
    );
  }

  async getStatusHistory(bookingId: number): Promise<BookingStatusHistory[]> {
    return this.statusHistoryRepo.find({
      where: { booking: { id: bookingId } },
      order: { createdAt: 'ASC' },
    });
  }

  async reserveInventory(
    manager: EntityManager,
    inventory: TicketInventory,
    quantity: number,
  ): Promise<TicketInventory> {
    this.validateInventoryQuantity(quantity);
    this.assertInventoryState(inventory);

    if (inventory.availableQuantity < quantity) {
      throw new ApplicationException(
        {
          code: ErrorCode.INSUFFICIENT_INVENTORY,
          message: 'Not enough inventory available',
          details: {
            availableQuantity: inventory.availableQuantity,
            requestedQuantity: quantity,
          },
        },
        HttpStatus.CONFLICT,
      );
    }

    inventory.reservedQuantity += quantity;
    inventory.availableQuantity -= quantity;
    return this.saveInventory(manager, inventory);
  }

  async consumeInventory(
    manager: EntityManager,
    inventory: TicketInventory,
    quantity: number,
  ): Promise<TicketInventory> {
    this.validateInventoryQuantity(quantity);
    this.assertInventoryState(inventory);

    if (inventory.reservedQuantity < quantity) {
      throw this.createInventoryStateException(
        'Cannot consume more reserved inventory than is currently reserved',
        {
          reservedQuantity: inventory.reservedQuantity,
          requestedQuantity: quantity,
        },
      );
    }

    inventory.reservedQuantity -= quantity;
    inventory.soldQuantity += quantity;
    return this.saveInventory(manager, inventory);
  }

  async restoreInventory(
    manager: EntityManager,
    inventory: TicketInventory,
    quantity: number,
  ): Promise<TicketInventory> {
    this.validateInventoryQuantity(quantity);
    this.assertInventoryState(inventory);

    if (inventory.reservedQuantity < quantity) {
      throw this.createInventoryStateException(
        'Cannot restore more reserved inventory than is currently reserved',
        {
          reservedQuantity: inventory.reservedQuantity,
          requestedQuantity: quantity,
        },
      );
    }

    inventory.reservedQuantity -= quantity;
    inventory.availableQuantity += quantity;
    return this.saveInventory(manager, inventory);
  }

  async createVoucherUsage(
    manager: EntityManager,
    usage: Partial<VoucherUsage>,
  ): Promise<VoucherUsage> {
    return this.getVoucherUsageRepo(manager).save(
      this.getVoucherUsageRepo(manager).create(usage),
    );
  }

  async findVoucherUsageForBooking(
    manager: EntityManager,
    bookingId: number,
  ): Promise<VoucherUsage | null> {
    return this.getVoucherUsageRepo(manager).findOne({
      where: {
        booking: { id: bookingId },
        status: VoucherUsageStatus.ACTIVE,
      },
      relations: ['voucher', 'user', 'booking'],
    });
  }

  async markVoucherUsageUsed(
    manager: EntityManager,
    usage: VoucherUsage,
    usedAt: Date,
  ): Promise<VoucherUsage> {
    usage.status = VoucherUsageStatus.USED;
    usage.usedAt = usedAt;
    return this.getVoucherUsageRepo(manager).save(usage);
  }

  async releaseVoucherUsage(
    manager: EntityManager,
    usage: VoucherUsage,
    releasedAt: Date,
    reason: string,
  ): Promise<VoucherUsage> {
    usage.status = VoucherUsageStatus.RELEASED;
    usage.releasedAt = releasedAt;
    usage.releaseReason = reason;
    return this.getVoucherUsageRepo(manager).save(usage);
  }

  async createPaymentSession(
    manager: EntityManager,
    session: Partial<PaymentSession>,
  ): Promise<PaymentSession> {
    return this.getPaymentSessionRepo(manager).save(
      this.getPaymentSessionRepo(manager).create(session),
    );
  }

  async findPaymentSessionForBooking(
    manager: EntityManager,
    bookingId: number,
  ): Promise<PaymentSession | null> {
    return this.getPaymentSessionRepo(manager).findOne({
      where: { booking: { id: bookingId } },
    });
  }

  async markPaymentSessionCompleted(
    manager: EntityManager,
    paymentSession: PaymentSession,
    completedAt: Date,
  ): Promise<PaymentSession> {
    paymentSession.status = PaymentSessionStatus.COMPLETED;
    paymentSession.completedAt = completedAt;
    return this.getPaymentSessionRepo(manager).save(paymentSession);
  }

  async markPaymentSessionExpired(
    manager: EntityManager,
    paymentSession: PaymentSession,
  ): Promise<PaymentSession> {
    paymentSession.status = PaymentSessionStatus.EXPIRED;
    return this.getPaymentSessionRepo(manager).save(paymentSession);
  }

  private validateInventoryQuantity(quantity: number): void {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Inventory quantity must be a positive integer',
          details: { quantity },
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  private assertInventoryState(inventory: TicketInventory): void {
    const values = [
      inventory.totalQuantity,
      inventory.reservedQuantity,
      inventory.soldQuantity,
      inventory.availableQuantity,
    ];

    if (values.some((value) => !Number.isInteger(value) || value < 0)) {
      throw this.createInventoryStateException(
        'Inventory contains invalid quantity values',
        {
          totalQuantity: inventory.totalQuantity,
          reservedQuantity: inventory.reservedQuantity,
          soldQuantity: inventory.soldQuantity,
          availableQuantity: inventory.availableQuantity,
        },
      );
    }

    if (
      inventory.totalQuantity !==
      inventory.reservedQuantity +
        inventory.soldQuantity +
        inventory.availableQuantity
    ) {
      throw this.createInventoryStateException(
        'Inventory quantities are inconsistent',
        {
          totalQuantity: inventory.totalQuantity,
          reservedQuantity: inventory.reservedQuantity,
          soldQuantity: inventory.soldQuantity,
          availableQuantity: inventory.availableQuantity,
        },
      );
    }
  }

  private createInventoryStateException(
    message: string,
    details: Record<string, number>,
  ): ApplicationException {
    return new ApplicationException(
      {
        code: ErrorCode.INVALID_BOOKING_STATE,
        message,
        details,
      },
      HttpStatus.CONFLICT,
    );
  }
}
