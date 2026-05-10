import { Voucher } from '../entities';

/**
 * Internal service shape for validated voucher state.
 */
export interface VoucherValidationResult {
  voucher: Voucher;
  usedCount: number;
  remainingUsage: number;
}
