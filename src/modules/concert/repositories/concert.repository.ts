import { Injectable } from '@nestjs/common';
import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Concert, TicketCategory, TicketInventory } from '../entities';
import { ConcertSaleStatus } from '../entities/concert-sale-status.enum';

@Injectable()
export class ConcertRepository {
  constructor(
    @InjectRepository(Concert)
    private readonly concertRepo: Repository<Concert>,
    @InjectRepository(TicketCategory)
    private readonly categoryRepo: Repository<TicketCategory>,
    @InjectRepository(TicketInventory)
    private readonly inventoryRepo: Repository<TicketInventory>,
  ) {}

  /**
   * Find all published concerts with pagination.
   * Returns only concerts that have been published (visible to customers).
   *
   * @param page - Page number (1-indexed)
   * @param limit - Items per page
   * @returns Object with data array and total count
   */
  async findPublishedConcerts(
    page: number,
    limit: number,
  ): Promise<{ data: Concert[]; total: number }> {
    const [data, total] = await this.concertRepo.findAndCount({
      where: { saleStatus: ConcertSaleStatus.PUBLISHED },
      order: { eventDate: 'ASC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total };
  }

  /**
   * Find a published concert by ID with all its ticket categories.
   * Returns null if concert is not published or not found.
   *
   * @param concertId - Concert identifier
   * @returns Concert with categories, or null if not found/not published
   */
  async findPublishedConcertById(concertId: number): Promise<Concert | null> {
    return this.concertRepo.findOne({
      where: {
        id: concertId,
        saleStatus: ConcertSaleStatus.PUBLISHED,
      },
      relations: ['categories', 'categories.inventory'],
    });
  }

  /**
   * Find a concert by ID regardless of status (for operator use).
   * Used internally when operators need to view or modify any concert.
   *
   * @param concertId - Concert identifier
   * @returns Concert with categories and inventory, or null if not found
   */
  async findConcertById(concertId: number): Promise<Concert | null> {
    return this.concertRepo.findOne({
      where: { id: concertId },
      relations: ['categories', 'categories.inventory'],
    });
  }

  /**
   * Create a new concert draft.
   * New concerts are created in DRAFT status and are not visible to customers.
   *
   * @param concertData - Concert data to create
   * @returns Saved concert entity
   */
  async createConcert(concertData: Partial<Concert>): Promise<Concert> {
    const concert = this.concertRepo.create({
      ...concertData,
      saleStatus: ConcertSaleStatus.DRAFT,
    });
    return this.concertRepo.save(concert);
  }

  /**
   * Update concert sale status.
   * Used to publish concerts or manage their visibility.
   *
   * @param concertId - Concert identifier
   * @param newStatus - New sale status
   * @returns Updated concert entity
   */
  async updateConcertStatus(
    concertId: number,
    newStatus: ConcertSaleStatus,
  ): Promise<Concert> {
    await this.concertRepo.update({ id: concertId }, { saleStatus: newStatus });
    const updated = await this.concertRepo.findOne({
      where: { id: concertId },
      relations: ['categories', 'categories.inventory'],
    });
    return updated as Concert;
  }

  /**
   * Find all active ticket categories for a concert.
   *
   * @param concertId - Concert identifier
   * @returns Array of active ticket categories
   */
  async findActiveCategoriesByConcertId(
    concertId: number,
  ): Promise<TicketCategory[]> {
    return this.categoryRepo.find({
      where: { concert: { id: concertId }, isActive: true },
      relations: ['inventory'],
      order: { sortOrder: 'ASC' },
    });
  }

  /**
   * Find ticket inventory for a specific category.
   * Includes current availability status.
   *
   * @param categoryId - Ticket category identifier
   * @returns Ticket inventory or null if not found
   */
  async findInventoryByCategoryId(
    categoryId: number,
  ): Promise<TicketInventory | null> {
    return this.inventoryRepo.findOne({
      where: { ticketCategory: { id: categoryId } },
    });
  }

  /**
   * Create a new ticket category with its inventory.
   * Can only be created for DRAFT concerts.
   * Initializes inventory with provided total quantity and available quantity.
   *
   * @param concertId - Concert identifier
   * @param categoryData - Category data (name, price, totalQuantity)
   * @returns Created ticket category with inventory
   */
  async createCategory(
    concertId: number,
    categoryData: {
      name: string;
      price: number;
      totalQuantity: number;
      currency: string;
      sortOrder: number;
      isActive: boolean;
    },
  ): Promise<TicketCategory> {
    const concert = await this.concertRepo.findOne({
      where: { id: concertId },
    });

    if (!concert) {
      throw new Error(`Concert with id ${concertId} not found`);
    }

    // Create ticket category
    const category = this.categoryRepo.create({
      concert,
      name: categoryData.name,
      price: categoryData.price.toFixed(2),
      currency: categoryData.currency,
      sortOrder: categoryData.sortOrder,
      isActive: categoryData.isActive,
    });

    const savedCategory = await this.categoryRepo.save(category);

    // Create ticket inventory
    const inventory = this.inventoryRepo.create({
      ticketCategory: savedCategory,
      totalQuantity: categoryData.totalQuantity,
      reservedQuantity: 0,
      soldQuantity: 0,
      availableQuantity: categoryData.totalQuantity,
      publishedAt: new Date(),
    });

    await this.inventoryRepo.save(inventory);

    // Reload category with inventory
    return this.categoryRepo.findOne({
      where: { id: savedCategory.id },
      relations: ['inventory'],
    }) as Promise<TicketCategory>;
  }
}
