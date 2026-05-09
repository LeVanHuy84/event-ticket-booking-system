import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Concert,
  ConcertSaleStatus,
  TicketCategory,
  TicketInventory,
} from '../entities';
import { CreateConcertDto } from '../dto/create-concert.dto';
import { ConcertDataDto, ConcertListItemDto, TicketCategoryDto } from '../dto';

@Injectable()
export class ConcertService {
  constructor(
    @InjectRepository(Concert)
    private readonly concertRepository: Repository<Concert>,
    @InjectRepository(TicketCategory)
    private readonly ticketCategoryRepository: Repository<TicketCategory>,
    @InjectRepository(TicketInventory)
    private readonly ticketInventoryRepository: Repository<TicketInventory>,
  ) {}

  /**
   * Get all published concerts
   */
  async getPublishedConcerts(): Promise<ConcertListItemDto[]> {
    const concerts = await this.concertRepository.find({
      where: { saleStatus: ConcertSaleStatus.PUBLISHED },
      relations: ['categories'],
      order: { createdAt: 'DESC' },
    });

    return concerts.map((concert) => ({
      id: concert.id,
      title: concert.title,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      categoryCount: concert.categories?.length ?? 0,
    }));
  }

  /**
   * Get concert detail by ID with categories and inventory
   */
  async getConcertDetail(id: number): Promise<ConcertDataDto> {
    const concert = await this.concertRepository.findOne({
      where: { id },
      relations: ['categories', 'categories.inventory'],
    });

    if (!concert) {
      throw new NotFoundException('Concert not found');
    }

    // Only return published concerts to public
    if (concert.saleStatus !== ConcertSaleStatus.PUBLISHED) {
      throw new NotFoundException('Concert not found');
    }

    const categories: TicketCategoryDto[] = (concert.categories ?? [])
      .filter((cat) => cat.isActive)
      .map((cat) => ({
        ticketCategoryId: cat.id,
        name: cat.name,
        price: parseFloat(cat.price),
        currency: cat.currency,
        availableQuantity: cat.inventory?.availableQuantity ?? 0,
      }));

    return {
      id: concert.id,
      title: concert.title,
      description: concert.description,
      eventDate: concert.eventDate,
      venueName: concert.venueName,
      saleStatus: concert.saleStatus,
      categories,
    };
  }

  /**
   * Create a concert draft
   */
  async createConcertDraft(dto: CreateConcertDto): Promise<ConcertDataDto> {
    const concert = this.concertRepository.create({
      title: dto.title,
      description: dto.description || '',
      eventDate: new Date(dto.eventDate),
      venueName: dto.venueName,
      saleStatus: ConcertSaleStatus.DRAFT,
      categories: [],
    });

    const savedConcert = await this.concertRepository.save(concert);

    return {
      id: savedConcert.id,
      title: savedConcert.title,
      description: savedConcert.description,
      eventDate: savedConcert.eventDate,
      venueName: savedConcert.venueName,
      saleStatus: savedConcert.saleStatus,
      categories: [],
    };
  }

  /**
   * Publish a concert draft
   */
  async publishConcert(id: number): Promise<ConcertDataDto> {
    const concert = await this.concertRepository.findOne({
      where: { id },
      relations: ['categories', 'categories.inventory'],
    });

    if (!concert) {
      throw new NotFoundException('Concert not found');
    }

    if (concert.saleStatus === ConcertSaleStatus.PUBLISHED) {
      throw new BadRequestException('Concert is already published');
    }

    // Validation: ensure concert has basic data
    if (!concert.title || !concert.eventDate || !concert.venueName) {
      throw new BadRequestException(
        'Concert must have title, event date, and venue name',
      );
    }

    // Update concert status
    concert.saleStatus = ConcertSaleStatus.PUBLISHED;
    const updatedConcert = await this.concertRepository.save(concert);

    // Update publishedAt timestamp for all categories' inventory
    if (concert.categories && concert.categories.length > 0) {
      const now = new Date();
      for (const category of concert.categories) {
        if (category.inventory) {
          category.inventory.publishedAt = now;
          await this.ticketInventoryRepository.save(category.inventory);
        }
      }
    }

    const categories: TicketCategoryDto[] = (updatedConcert.categories ?? [])
      .filter((cat) => cat.isActive)
      .map((cat) => ({
        ticketCategoryId: cat.id,
        name: cat.name,
        price: parseFloat(cat.price),
        currency: cat.currency,
        availableQuantity: cat.inventory?.availableQuantity ?? 0,
      }));

    return {
      id: updatedConcert.id,
      title: updatedConcert.title,
      description: updatedConcert.description,
      eventDate: updatedConcert.eventDate,
      venueName: updatedConcert.venueName,
      saleStatus: updatedConcert.saleStatus,
      categories,
    };
  }
}
