import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  HttpCode,
  HttpStatus,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ConcertService } from '../services/concert.service';
import { Public } from '../../../common/decorators/public.decorator';
import { Roles } from '../../../common/decorators/roles.decorator';
import { UserRole } from '../../../common/enums/user-role.enum';
import {
  CreateConcertDto,
  ConcertResponseDto,
  ConcertListResponseDto,
} from '../dto';
import { createSuccessResponse } from '../../../common/responses/response.helpers';
import { ApiStandardErrors, ApiSuccess } from '../../../common/swagger/helpers';

@ApiTags('Concerts')
@Controller({
  path: 'concerts',
  version: '1',
})
export class ConcertController {
  constructor(private readonly concertService: ConcertService) {}

  /**
   * List published concerts
   */
  @Public()
  @Get()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'List published concerts' })
  @ApiSuccess(ConcertListResponseDto)
  @ApiStandardErrors()
  async listConcerts(): Promise<ConcertListResponseDto> {
    const concerts = await this.concertService.getPublishedConcerts();
    return createSuccessResponse(concerts);
  }

  /**
   * Get concert detail by ID
   */
  @Public()
  @Get(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Get concert detail' })
  @ApiResponse({
    status: 200,
    description: 'OK',
    type: ConcertResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Not found',
  })
  @ApiStandardErrors()
  async getConcertDetail(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ConcertResponseDto> {
    const concert = await this.concertService.getConcertDetail(id);
    return createSuccessResponse(concert);
  }

  /**
   * Create concert draft
   */
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create concert draft' })
  @ApiResponse({
    status: 201,
    description: 'Created',
    type: ConcertResponseDto,
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid concert data',
  })
  @ApiStandardErrors()
  async createConcert(
    @Body() dto: CreateConcertDto,
  ): Promise<ConcertResponseDto> {
    const concert = await this.concertService.createConcertDraft(dto);
    return createSuccessResponse(concert);
  }

  /**
   * Publish concert
   */
  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.OPERATOR, UserRole.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Publish concert' })
  @ApiResponse({
    status: 200,
    description: 'Published',
    type: ConcertResponseDto,
  })
  @ApiResponse({
    status: 404,
    description: 'Not found',
  })
  @ApiStandardErrors()
  async publishConcert(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ConcertResponseDto> {
    const concert = await this.concertService.publishConcert(id);
    return createSuccessResponse(concert);
  }
}
