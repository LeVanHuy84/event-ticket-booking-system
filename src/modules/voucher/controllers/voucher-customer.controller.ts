import { Controller, Get, Param } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../../../common/decorators/public.decorator';
import { ApiStandardErrors, ApiSuccess } from '../../../common/swagger';
import { CustomerVoucherDetailDto } from '../dto';
import { VoucherService } from '../services';

@ApiTags('Vouchers')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'vouchers', version: '1' })
export class VoucherCustomerController {
  constructor(private readonly voucherService: VoucherService) {}

  /**
   * Get one voucher by code for customer-side validation support.
   * Only returns voucher data when active, in valid window, and with remaining usage.
   */
  @Get(':code')
  @Public()
  @ApiOperation({
    summary: 'Get voucher by code',
    description:
      'Returns voucher details only when the voucher is active, in valid window, and has remaining usage.',
  })
  @ApiParam({
    name: 'code',
    type: 'string',
    description: 'Voucher code',
    example: 'WELCOME50',
  })
  @ApiSuccess(CustomerVoucherDetailDto)
  @ApiStandardErrors()
  async getVoucherByCode(
    @Param('code') code: string,
  ): Promise<CustomerVoucherDetailDto> {
    return this.voucherService.getPublicVoucherByCode(code);
  }
}
