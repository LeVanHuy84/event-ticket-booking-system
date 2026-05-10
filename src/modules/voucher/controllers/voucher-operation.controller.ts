import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import { RolesGuard } from '../../../common/guards/roles.guard';
import type { PaginatedResponse } from '../../../common/interfaces';
import {
  ApiPaginatedResponse,
  ApiStandardErrors,
  ApiSuccess,
} from '../../../common/swagger';
import {
  CreateVoucherDto,
  ListOperationVouchersQueryDto,
  OperationVoucherDto,
  UpdateVoucherStatusDto,
} from '../dto';
import { VoucherService } from '../services';

@ApiTags('Operations - Vouchers')
@ApiBearerAuth('bearerAuth')
@Controller({ path: 'operations/vouchers', version: '1' })
@UseGuards(RolesGuard)
export class VoucherOperationController {
  constructor(private readonly voucherService: VoucherService) {}

  /**
   * Create a voucher campaign.
   * Requires OPERATOR or ADMIN role.
   */
  @Post()
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Create voucher campaign',
    description: 'Create a new voucher campaign with quota and active window',
  })
  @ApiSuccess(OperationVoucherDto, HttpStatus.CREATED)
  @ApiStandardErrors()
  async createVoucher(
    @Body() dto: CreateVoucherDto,
  ): Promise<OperationVoucherDto> {
    return this.voucherService.createVoucher(dto);
  }

  /**
   * Update voucher active status.
   * Requires OPERATOR or ADMIN role.
   */
  @Patch(':id/status')
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'Update voucher status',
    description: 'Enable or disable a voucher campaign',
  })
  @ApiParam({
    name: 'id',
    type: 'integer',
    description: 'Voucher identifier',
    example: 1,
  })
  @ApiSuccess(OperationVoucherDto)
  @ApiStandardErrors()
  async updateVoucherStatus(
    @Param('id', ParseIntPipe) voucherId: number,
    @Body() dto: UpdateVoucherStatusDto,
  ): Promise<OperationVoucherDto> {
    return this.voucherService.updateVoucherStatus(voucherId, dto);
  }

  /**
   * List vouchers for operation dashboard.
   * Requires OPERATOR or ADMIN role.
   */
  @Get()
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiOperation({
    summary: 'List vouchers (paginated)',
    description: 'Returns a paginated list of vouchers for operation use',
  })
  @ApiPaginatedResponse(OperationVoucherDto)
  @ApiStandardErrors()
  async listVouchers(
    @Query() query: ListOperationVouchersQueryDto,
  ): Promise<PaginatedResponse<OperationVoucherDto>> {
    return this.voucherService.listOperationVouchers(query);
  }
}
