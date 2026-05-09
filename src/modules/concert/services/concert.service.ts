import { Injectable, HttpStatus } from '@nestjs/common';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';
import { Concert, ConcertSaleStatus } from '../entities';
import { ConcertRepository } from '../repositories/concert.repository';
import {
  CreateConcertDto,
  UpdateConcertStatusDto,
  CreateTicketCategoryDto,
} from '../dto';

@Injectable()
export class ConcertService {
  constructor(private readonly concertRepository: ConcertRepository) {}

  /**
   * Get paginated list of published concerts visible to customers.
   * Only returns concerts in PUBLISHED state.
   *
   * @param page - Page number (1-indexed)
   * @param limit - Items per page
   * @returns Array of published concerts and total count
   */
  async getPublishedConcerts(
    page: number,
    limit: number,
  ): Promise<{ data: Concert[]; total: number }> {
    return this.concertRepository.findPublishedConcerts(page, limit);
  }

  /**
   * Get a single published concert with full details including categories and inventory.
   * Only returns concerts in PUBLISHED state to customers.
   *
   * @param concertId - Concert identifier
   * @returns Published concert with categories and inventory
   * @throws ApplicationException with NOT_FOUND if concert not published/found
   */
  async getPublishedConcertDetail(concertId: number): Promise<Concert> {
    const concert =
      await this.concertRepository.findPublishedConcertById(concertId);

    if (!concert) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Concert not found or not available for booking',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    return concert;
  }

  /**
   * Create a new concert draft for operators.
   * New concerts start in DRAFT status and are not visible to customers until published.
   *
   * @param dto - Concert creation data
   * @returns Created concert entity
   */
  async createConcert(dto: CreateConcertDto): Promise<Concert> {
    const concert = await this.concertRepository.createConcert({
      title: dto.title,
      description: dto.description,
      eventDate: new Date(dto.eventDate),
      venueName: dto.venueName,
    });

    return concert;
  }

  /**
   * Update concert status (publish a concert).
   * Currently supports transitioning from DRAFT to PUBLISHED.
   * Publishing makes the concert visible to customers for booking.
   *
   * @param concertId - Concert identifier
   * @param dto - Status update data
   * @returns Updated concert entity
   * @throws ApplicationException with NOT_FOUND if concert not found
   * @throws ApplicationException with CONFLICT if status transition is invalid
   */
  async updateConcertStatus(
    concertId: number,
    dto: UpdateConcertStatusDto,
  ): Promise<Concert> {
    const concert = await this.concertRepository.findConcertById(concertId);

    if (!concert) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Concert not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    // Validate status transition
    if (dto.saleStatus === ConcertSaleStatus.PUBLISHED) {
      // Require at least one ticket category before publishing
      if (!concert.categories || concert.categories.length === 0) {
        throw new ApplicationException(
          {
            code: ErrorCode.CONFLICT,
            message:
              'Concert must have at least one ticket category before publishing',
          },
          HttpStatus.CONFLICT,
        );
      }

      if (concert.saleStatus === ConcertSaleStatus.PUBLISHED) {
        throw new ApplicationException(
          {
            code: ErrorCode.CONFLICT,
            message: 'Concert is already published',
          },
          HttpStatus.CONFLICT,
        );
      }
    } else {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: `Invalid status transition to ${dto.saleStatus}`,
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.concertRepository.updateConcertStatus(
      concertId,
      dto.saleStatus as ConcertSaleStatus,
    );
  }

  /**
   * Create a new ticket category for a concert draft.
   * Can only be added to DRAFT concerts.
   * Initializes inventory for the category.
   *
   * @param concertId - Concert identifier
   * @param dto - Category creation data
   * @returns Created ticket category with inventory
   * @throws ApplicationException with NOT_FOUND if concert not found
   * @throws ApplicationException with CONFLICT if concert not in DRAFT status
   * @throws ApplicationException with BAD_REQUEST if validation fails
   */
  async createCategory(
    concertId: number,
    dto: CreateTicketCategoryDto,
  ): Promise<{
    id: number;
    concertId: number;
    name: string;
    price: string;
    currency: string;
    sortOrder: number;
    isActive: boolean;
    totalQuantity: number;
    reservedQuantity: number;
    availableQuantity: number;
    createdAt: Date;
    updatedAt: Date;
  }> {
    // Validate concert exists
    const concert = await this.concertRepository.findConcertById(concertId);

    if (!concert) {
      throw new ApplicationException(
        {
          code: ErrorCode.RESOURCE_NOT_FOUND,
          message: 'Concert not found',
        },
        HttpStatus.NOT_FOUND,
      );
    }

    // Validate concert is in DRAFT status
    if (concert.saleStatus !== ConcertSaleStatus.DRAFT) {
      throw new ApplicationException(
        {
          code: ErrorCode.CONFLICT,
          message:
            'Cannot add categories to a published concert. Categories can only be added to DRAFT concerts.',
        },
        HttpStatus.CONFLICT,
      );
    }

    // Validate price and quantity
    if (dto.price <= 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Price must be greater than 0',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    if (dto.totalQuantity <= 0) {
      throw new ApplicationException(
        {
          code: ErrorCode.BAD_REQUEST,
          message: 'Total quantity must be greater than 0',
        },
        HttpStatus.BAD_REQUEST,
      );
    }

    const category = await this.concertRepository.createCategory(concertId, {
      name: dto.name,
      price: dto.price,
      totalQuantity: dto.totalQuantity,
      currency: (dto.currency ?? 'VND').toUpperCase(),
      sortOrder: dto.sortOrder ?? 0,
      isActive: dto.isActive ?? true,
    });

    return {
      id: category.id,
      concertId: concert.id,
      name: category.name,
      price: category.price,
      currency: category.currency,
      sortOrder: category.sortOrder,
      isActive: category.isActive,
      totalQuantity: category.inventory.totalQuantity,
      reservedQuantity: category.inventory.reservedQuantity,
      availableQuantity: category.inventory.availableQuantity,
      createdAt: category.createdAt,
      updatedAt: category.updatedAt,
    };
  }
}
