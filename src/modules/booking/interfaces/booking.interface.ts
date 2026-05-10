/**
 * Booking module interfaces.
 */

import { BookingStatus } from '../entities';

/**
 * Booking filter criteria for queries.
 */
export interface BookingFilterCriteria {
  status?: BookingStatus;
  concertId?: number;
  userId?: number;
  createdAfter?: Date;
  createdBefore?: Date;
}

/**
 * Booking mapping result for response DTO creation.
 */
export interface BookingMappingResult {
  bookingCode: string;
  status: string;
  concertTitle: string;
  eventDate: string;
  subtotalAmount: string;
  discountAmount: string;
  totalAmount: string;
  reservedAt: string;
  paymentDeadlineAt: string | null;
  paidAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
}
