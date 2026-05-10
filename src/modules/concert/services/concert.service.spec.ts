import { Test, TestingModule } from '@nestjs/testing';
import { HttpStatus } from '@nestjs/common';
import { ConcertService } from './concert.service';
import { ConcertRepository } from '../repositories/concert.repository';
import {
  Concert,
  ConcertSaleStatus,
  TicketCategory,
  TicketInventory,
} from '../entities';
import { ApplicationException } from '../../../common/exceptions/application.exception';
import { ErrorCode } from '../../../common/exceptions/error-code.enum';

describe('ConcertService', () => {
  let service: ConcertService;
  let mockRepository: jest.Mocked<ConcertRepository>;

  const createMockTicketInventory = (
    overrides?: Partial<TicketInventory>,
  ): TicketInventory => {
    return {
      id: 1,
      totalQuantity: 1000,
      reservedQuantity: 0,
      soldQuantity: 0,
      availableQuantity: 1000,
      publishedAt: new Date(),
      ticketCategory: {
        id: 1,
        name: 'General Admission',
        price: '500000',
        currency: 'VND',
        sortOrder: 0,
        isActive: true,
        concert: {} as any,
        bookingItems: [],
        inventory: undefined as any,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    };
  };

  const createMockTicketCategory = (
    overrides?: Partial<TicketCategory>,
  ): TicketCategory => {
    const inventory = createMockTicketInventory();
    return {
      id: 1,
      name: 'General Admission',
      price: '500000',
      currency: 'VND',
      sortOrder: 0,
      isActive: true,
      inventory,
      concert: createMockConcert(),
      bookingItems: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    };
  };

  const createMockConcert = (overrides?: Partial<Concert>): Concert => {
    return {
      id: 1,
      title: 'Test Concert',
      description: 'A test concert',
      eventDate: new Date(Date.now() + 86400000),
      venueName: 'Test Venue',
      saleStatus: ConcertSaleStatus.DRAFT,
      categories: [],
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    };
  };

  beforeEach(async () => {
    mockRepository = {
      findPublishedConcerts: jest.fn(),
      findPublishedConcertById: jest.fn(),
      findConcertById: jest.fn(),
      createConcert: jest.fn(),
      updateConcertStatus: jest.fn(),
      createCategory: jest.fn(),
      findActiveCategoriesByConcertId: jest.fn(),
      findInventoryByCategoryId: jest.fn(),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConcertService,
        {
          provide: ConcertRepository,
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<ConcertService>(ConcertService);
  });

  describe('getPublishedConcertDetail', () => {
    describe('successful retrieval', () => {
      it('should return published concert', async () => {
        const publishedConcert = createMockConcert({
          id: 1,
          saleStatus: ConcertSaleStatus.PUBLISHED,
          categories: [createMockTicketCategory({ id: 1 })],
        });

        mockRepository.findPublishedConcertById.mockResolvedValue(
          publishedConcert,
        );

        const result = await service.getPublishedConcertDetail(1);

        expect(result.id).toBe(1);
        expect(result.saleStatus).toBe(ConcertSaleStatus.PUBLISHED);
        expect(result.categories.length).toBeGreaterThan(0);
        expect(mockRepository.findPublishedConcertById).toHaveBeenCalledWith(1);
      });

      it('should include all category and inventory details', async () => {
        const category = createMockTicketCategory({
          id: 1,
          name: 'VIP Seats',
          price: '1000000',
          inventory: createMockTicketInventory({
            totalQuantity: 500,
            availableQuantity: 450,
          }),
        });

        const publishedConcert = createMockConcert({
          id: 5,
          saleStatus: ConcertSaleStatus.PUBLISHED,
          categories: [category],
        });

        mockRepository.findPublishedConcertById.mockResolvedValue(
          publishedConcert,
        );

        const result = await service.getPublishedConcertDetail(5);

        expect(result.categories[0].name).toBe('VIP Seats');
        expect(result.categories[0].price).toBe('1000000');
        expect(result.categories[0].inventory.totalQuantity).toBe(500);
      });
    });

    describe('retrieval failures', () => {
      it('should reject missing concert', async () => {
        mockRepository.findPublishedConcertById.mockResolvedValue(null);

        try {
          await service.getPublishedConcertDetail(999);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.RESOURCE_NOT_FOUND,
          );
          expect((error as any).status).toBe(HttpStatus.NOT_FOUND);
        }
      });

      it('should reject unpublished concert', async () => {
        mockRepository.findPublishedConcertById.mockResolvedValue(null);

        try {
          await service.getPublishedConcertDetail(2);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
        }
      });
    });
  });

  describe('createConcert', () => {
    it('should create concert in draft status', async () => {
      const dto = {
        title: 'New Concert',
        description: 'A new concert event',
        eventDate: new Date(Date.now() + 86400000).toISOString(),
        venueName: 'New Venue',
      };

      const createdConcert = createMockConcert({
        id: 10,
        ...dto,
        eventDate: new Date(dto.eventDate),
        saleStatus: ConcertSaleStatus.DRAFT,
      });

      mockRepository.createConcert.mockResolvedValue(createdConcert);

      const result = await service.createConcert(dto);

      expect(result.id).toBe(10);
      expect(result.saleStatus).toBe(ConcertSaleStatus.DRAFT);
      expect(result.title).toBe('New Concert');
    });
  });

  describe('updateConcertStatus - Publishing Workflow', () => {
    describe('successful publishing', () => {
      it('should publish draft concert successfully', async () => {
        const draftConcert = createMockConcert({
          id: 1,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [createMockTicketCategory()],
        });

        const publishedConcert = createMockConcert({
          ...draftConcert,
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });

        mockRepository.findConcertById.mockResolvedValue(draftConcert);
        mockRepository.updateConcertStatus.mockResolvedValue(publishedConcert);

        const result = await service.updateConcertStatus(1, {
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });

        expect(result.saleStatus).toBe(ConcertSaleStatus.PUBLISHED);
        expect(mockRepository.updateConcertStatus).toHaveBeenCalledWith(
          1,
          ConcertSaleStatus.PUBLISHED,
        );
      });

      it('should publish concert with multiple categories', async () => {
        const categories = [
          createMockTicketCategory({ id: 1, name: 'VIP' }),
          createMockTicketCategory({ id: 2, name: 'General Admission' }),
          createMockTicketCategory({ id: 3, name: 'Balcony' }),
        ];

        const draftConcert = createMockConcert({
          id: 2,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories,
        });

        const publishedConcert = createMockConcert({
          ...draftConcert,
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });

        mockRepository.findConcertById.mockResolvedValue(draftConcert);
        mockRepository.updateConcertStatus.mockResolvedValue(publishedConcert);

        const result = await service.updateConcertStatus(2, {
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });

        expect(result.saleStatus).toBe(ConcertSaleStatus.PUBLISHED);
      });
    });

    describe('publishing constraints', () => {
      it('should reject publishing concert without categories', async () => {
        const draftConcertNoCats = createMockConcert({
          id: 3,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        mockRepository.findConcertById.mockResolvedValue(draftConcertNoCats);

        try {
          await service.updateConcertStatus(3, {
            saleStatus: ConcertSaleStatus.PUBLISHED,
          });
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
          expect((error as any).status).toBe(HttpStatus.CONFLICT);
        }
      });

      it('should reject publishing already published concert', async () => {
        const alreadyPublished = createMockConcert({
          id: 4,
          saleStatus: ConcertSaleStatus.PUBLISHED,
          categories: [createMockTicketCategory()],
        });

        mockRepository.findConcertById.mockResolvedValue(alreadyPublished);

        try {
          await service.updateConcertStatus(4, {
            saleStatus: ConcertSaleStatus.PUBLISHED,
          });
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
          expect((error as any).status).toBe(HttpStatus.CONFLICT);
        }
      });

      it('should reject invalid status transition', async () => {
        const concert = createMockConcert({
          id: 5,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [createMockTicketCategory()],
        });

        mockRepository.findConcertById.mockResolvedValue(concert);

        try {
          await service.updateConcertStatus(5, {
            saleStatus: 'INVALID_STATUS' as ConcertSaleStatus,
          });
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
        }
      });
    });

    describe('publishing failures', () => {
      it('should reject missing concert', async () => {
        mockRepository.findConcertById.mockResolvedValue(null);

        try {
          await service.updateConcertStatus(999, {
            saleStatus: ConcertSaleStatus.PUBLISHED,
          });
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.RESOURCE_NOT_FOUND,
          );
          expect((error as any).status).toBe(HttpStatus.NOT_FOUND);
        }
      });
    });
  });

  describe('createCategory - Ticket Category Workflow', () => {
    describe('successful category creation', () => {
      it('should create category successfully', async () => {
        const concert = createMockConcert({
          id: 1,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        const dto = {
          name: 'Premium Seats',
          price: 750000,
          totalQuantity: 300,
          currency: 'vnd',
          sortOrder: 0,
          isActive: true,
        };

        const createdCategory = createMockTicketCategory({
          id: 1,
          name: 'Premium Seats',
          price: '750000',
          currency: 'VND',
          inventory: createMockTicketInventory({
            totalQuantity: 300,
            availableQuantity: 300,
          }),
        });

        mockRepository.findConcertById.mockResolvedValue(concert);
        mockRepository.createCategory.mockResolvedValue(createdCategory);

        const result = await service.createCategory(1, dto);

        expect(result.name).toBe('Premium Seats');
        expect(result.price).toBe('750000');
        expect(result.totalQuantity).toBe(300);
        expect(result.currency).toBe('VND');
      });

      it('should normalize currency to uppercase', async () => {
        const concert = createMockConcert({
          id: 2,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        const dto = {
          name: 'Standard',
          price: 500000,
          totalQuantity: 500,
          currency: 'usd',
          sortOrder: 1,
          isActive: true,
        };

        const createdCategory = createMockTicketCategory({
          id: 2,
          currency: 'USD',
        });

        mockRepository.findConcertById.mockResolvedValue(concert);
        mockRepository.createCategory.mockResolvedValue(createdCategory);

        const result = await service.createCategory(2, dto);

        const callArgs = mockRepository.createCategory.mock.calls[0][1];
        expect(callArgs.currency).toBe('USD');
        expect(result.currency).toBe('USD');
      });

      it('should use VND as default currency if not provided', async () => {
        const concert = createMockConcert({
          id: 3,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        const dto = {
          name: 'Default Currency',
          price: 600000,
          totalQuantity: 200,
          sortOrder: 2,
          isActive: true,
        };

        const createdCategory = createMockTicketCategory({
          id: 3,
          currency: 'VND',
        });

        mockRepository.findConcertById.mockResolvedValue(concert);
        mockRepository.createCategory.mockResolvedValue(createdCategory);

        await service.createCategory(3, dto);

        const callArgs = mockRepository.createCategory.mock.calls[0][1];
        expect(callArgs.currency).toBe('VND');
      });

      it('should use 0 as default sort order if not provided', async () => {
        const concert = createMockConcert({
          id: 4,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        const dto = {
          name: 'Default Sort',
          price: 400000,
          totalQuantity: 400,
          isActive: true,
        };

        const createdCategory = createMockTicketCategory({
          id: 4,
          sortOrder: 0,
        });

        mockRepository.findConcertById.mockResolvedValue(concert);
        mockRepository.createCategory.mockResolvedValue(createdCategory);

        await service.createCategory(4, dto);

        const callArgs = mockRepository.createCategory.mock.calls[0][1];
        expect(callArgs.sortOrder).toBe(0);
      });

      it('should use true as default active status if not provided', async () => {
        const concert = createMockConcert({
          id: 5,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        const dto = {
          name: 'Default Active',
          price: 300000,
          totalQuantity: 100,
        };

        const createdCategory = createMockTicketCategory({
          id: 5,
          isActive: true,
        });

        mockRepository.findConcertById.mockResolvedValue(concert);
        mockRepository.createCategory.mockResolvedValue(createdCategory);

        await service.createCategory(5, dto);

        const callArgs = mockRepository.createCategory.mock.calls[0][1];
        expect(callArgs.isActive).toBe(true);
      });
    });

    describe('category creation constraints', () => {
      it('should reject category creation for published concert', async () => {
        const publishedConcert = createMockConcert({
          id: 10,
          saleStatus: ConcertSaleStatus.PUBLISHED,
          categories: [createMockTicketCategory()],
        });

        const dto = {
          name: 'New Category',
          price: 500000,
          totalQuantity: 300,
          isActive: true,
        };

        mockRepository.findConcertById.mockResolvedValue(publishedConcert);

        try {
          await service.createCategory(10, dto);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
          expect((error as any).status).toBe(HttpStatus.CONFLICT);
        }
      });

      it('should reject invalid price (zero or negative)', async () => {
        const concert = createMockConcert({
          id: 11,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        mockRepository.findConcertById.mockResolvedValue(concert);

        const dtoZero = {
          name: 'Zero Price',
          price: 0,
          totalQuantity: 100,
          isActive: true,
        };

        try {
          await service.createCategory(11, dtoZero);
          fail('Should have thrown for zero price');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
        }
      });

      it('should reject negative price', async () => {
        const concert = createMockConcert({
          id: 12,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        mockRepository.findConcertById.mockResolvedValue(concert);

        const dtoNegative = {
          name: 'Negative Price',
          price: -100000,
          totalQuantity: 100,
          isActive: true,
        };

        try {
          await service.createCategory(12, dtoNegative);
          fail('Should have thrown for negative price');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
        }
      });

      it('should reject invalid quantity (zero or negative)', async () => {
        const concert = createMockConcert({
          id: 13,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        mockRepository.findConcertById.mockResolvedValue(concert);

        const dtoZeroQuantity = {
          name: 'Zero Quantity',
          price: 500000,
          totalQuantity: 0,
          isActive: true,
        };

        try {
          await service.createCategory(13, dtoZeroQuantity);
          fail('Should have thrown for zero quantity');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
        }
      });

      it('should reject negative quantity', async () => {
        const concert = createMockConcert({
          id: 14,
          saleStatus: ConcertSaleStatus.DRAFT,
          categories: [],
        });

        mockRepository.findConcertById.mockResolvedValue(concert);

        const dtoNegativeQuantity = {
          name: 'Negative Quantity',
          price: 500000,
          totalQuantity: -50,
          isActive: true,
        };

        try {
          await service.createCategory(14, dtoNegativeQuantity);
          fail('Should have thrown for negative quantity');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.BAD_REQUEST,
          );
        }
      });

      it('should reject missing concert', async () => {
        mockRepository.findConcertById.mockResolvedValue(null);

        const dto = {
          name: 'Any Category',
          price: 500000,
          totalQuantity: 100,
          isActive: true,
        };

        try {
          await service.createCategory(999, dto);
          fail('Should have thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(ApplicationException);
          expect((error as ApplicationException).code).toBe(
            ErrorCode.RESOURCE_NOT_FOUND,
          );
          expect((error as any).status).toBe(HttpStatus.NOT_FOUND);
        }
      });
    });
  });

  describe('publishing workflow business rules', () => {
    it('should enforce minimum one category before publishing', async () => {
      // Create concert with no categories
      const concertNoCats = createMockConcert({
        id: 20,
        saleStatus: ConcertSaleStatus.DRAFT,
        categories: [],
      });

      // Try to publish without categories - should fail
      mockRepository.findConcertById.mockResolvedValue(concertNoCats);

      try {
        await service.updateConcertStatus(20, {
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });
        fail('Should have rejected publishing without categories');
      } catch (error) {
        expect(error).toBeInstanceOf(ApplicationException);
        expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
      }

      // Add one category
      const concertWithCat = createMockConcert({
        id: 20,
        saleStatus: ConcertSaleStatus.DRAFT,
        categories: [createMockTicketCategory({ id: 1 })],
      });

      // Now publishing should succeed
      mockRepository.findConcertById.mockResolvedValue(concertWithCat);
      mockRepository.updateConcertStatus.mockResolvedValue({
        ...concertWithCat,
        saleStatus: ConcertSaleStatus.PUBLISHED,
      });

      const result = await service.updateConcertStatus(20, {
        saleStatus: ConcertSaleStatus.PUBLISHED,
      });

      expect(result.saleStatus).toBe(ConcertSaleStatus.PUBLISHED);
    });

    it('should prevent republishing already published concerts', async () => {
      const publishedConcert = createMockConcert({
        id: 21,
        saleStatus: ConcertSaleStatus.PUBLISHED,
        categories: [createMockTicketCategory()],
      });

      mockRepository.findConcertById.mockResolvedValue(publishedConcert);

      // First publish attempt (already published)
      try {
        await service.updateConcertStatus(21, {
          saleStatus: ConcertSaleStatus.PUBLISHED,
        });
        fail('Should have rejected republishing');
      } catch (error) {
        expect(error).toBeInstanceOf(ApplicationException);
        expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
      }
    });

    it('should prevent adding categories to published concerts', async () => {
      const publishedConcert = createMockConcert({
        id: 22,
        saleStatus: ConcertSaleStatus.PUBLISHED,
        categories: [createMockTicketCategory({ id: 1 })],
      });

      mockRepository.findConcertById.mockResolvedValue(publishedConcert);

      const dto = {
        name: 'New Category',
        price: 500000,
        totalQuantity: 100,
        isActive: true,
      };

      try {
        await service.createCategory(22, dto);
        fail('Should have rejected adding category to published concert');
      } catch (error) {
        expect(error).toBeInstanceOf(ApplicationException);
        expect((error as ApplicationException).code).toBe(ErrorCode.CONFLICT);
      }
    });
  });

  describe('ticket category validation', () => {
    it('should validate all price and quantity constraints together', async () => {
      const concert = createMockConcert({
        id: 30,
        saleStatus: ConcertSaleStatus.DRAFT,
        categories: [],
      });

      mockRepository.findConcertById.mockResolvedValue(concert);

      // Valid category with minimum values
      const validDto = {
        name: 'Valid Category',
        price: 1,
        totalQuantity: 1,
        isActive: true,
      };

      const createdCategory = createMockTicketCategory({
        price: '1',
        inventory: createMockTicketInventory({
          totalQuantity: 1,
          availableQuantity: 1,
        }),
      });

      mockRepository.createCategory.mockResolvedValue(createdCategory);

      const result = await service.createCategory(30, validDto);

      expect(result.price).toBe('1');
      expect(result.totalQuantity).toBe(1);
    });
  });
});
