import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Voucher, VoucherUsage } from './entities';
import {
  VoucherCustomerController,
  VoucherOperationController,
} from './controllers';
import { VoucherService } from './services';
import { VoucherRepository } from './repositories';

@Module({
  imports: [TypeOrmModule.forFeature([Voucher, VoucherUsage])],
  controllers: [VoucherCustomerController, VoucherOperationController],
  providers: [VoucherService, VoucherRepository],
  exports: [VoucherService],
})
export class VoucherModule {}
