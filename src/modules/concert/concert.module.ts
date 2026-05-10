import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Concert, TicketCategory, TicketInventory } from './entities';
import {
  ConcertCustomerController,
  ConcertOperationController,
} from './controllers';
import { ConcertService } from './services';
import { ConcertRepository } from './repositories';

@Module({
  imports: [
    TypeOrmModule.forFeature([Concert, TicketCategory, TicketInventory]),
  ],
  controllers: [ConcertCustomerController, ConcertOperationController],
  providers: [ConcertService, ConcertRepository],
  exports: [ConcertService],
})
export class ConcertModule {}
