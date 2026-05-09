import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConcertController } from './controllers/concert.controller';
import { ConcertService } from './services/concert.service';
import { Concert, TicketCategory, TicketInventory } from './entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Concert, TicketCategory, TicketInventory]),
  ],
  controllers: [ConcertController],
  providers: [ConcertService],
  exports: [ConcertService],
})
export class ConcertModule {}
