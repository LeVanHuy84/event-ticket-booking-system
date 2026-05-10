import { Injectable } from '@nestjs/common';
import { Booking } from '../entities';
import { GetBookingDetailDto, GetBookingListItemDto } from '../dto';
import { VoucherUsageStatus } from '../../voucher/entities';

@Injectable()
export class BookingMapper {
  toDetailDto(booking: Booking): GetBookingDetailDto {
    const voucherUsage =
      booking.voucherUsages?.find(
        (usage) =>
          usage.status === VoucherUsageStatus.ACTIVE ||
          usage.status === VoucherUsageStatus.USED,
      ) || booking.voucherUsages?.[0];

    return {
      bookingCode: booking.bookingCode,
      status: booking.status,
      concertTitle: booking.concert?.title || '',
      eventDate: booking.concert?.eventDate
        ? new Date(booking.concert.eventDate).toISOString()
        : '',
      subtotalAmount: booking.subtotalAmount,
      discountAmount: booking.discountAmount,
      totalAmount: booking.totalAmount,
      reservedAt: booking.reservedAt
        ? new Date(booking.reservedAt).toISOString()
        : '',
      paymentDeadlineAt: booking.paymentDeadlineAt
        ? new Date(booking.paymentDeadlineAt).toISOString()
        : null,
      paidAt: booking.paidAt ? new Date(booking.paidAt).toISOString() : null,
      cancelledAt: booking.cancelledAt
        ? new Date(booking.cancelledAt).toISOString()
        : null,
      cancelReason: booking.cancelReason,
      voucherCode: voucherUsage?.voucher?.code || null,
      voucherDiscountAmount: voucherUsage ? booking.discountAmount : null,
      items: (booking.items || []).map((item) => ({
        ticketCategoryId: item.ticketCategory?.id || 0,
        categoryName: item.ticketCategory?.name || '',
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      })),
    };
  }

  toListItemDto(booking: Booking): GetBookingListItemDto {
    return {
      bookingCode: booking.bookingCode,
      status: booking.status,
      userId: booking.user?.id || 0,
      concertId: booking.concert?.id || 0,
      concertTitle: booking.concert?.title || '',
      totalAmount: booking.totalAmount,
      reservedAt: booking.reservedAt
        ? new Date(booking.reservedAt).toISOString()
        : '',
      paidAt: booking.paidAt ? new Date(booking.paidAt).toISOString() : null,
      cancelledAt: booking.cancelledAt
        ? new Date(booking.cancelledAt).toISOString()
        : null,
    };
  }
}
