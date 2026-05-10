import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from './common/decorators/public.decorator';

@ApiTags('Health')
@Controller({
  path: 'health',
  version: '1',
})
export class AppController {
  @Get()
  @Public()
  @ApiOperation({
    summary: 'Health check',
    description: 'Check API availability and service status',
  })
  @ApiOkResponse({
    description: 'Service is healthy',
    schema: {
      example: {
        success: true,
        data: {
          status: 'ok',
          service: 'event-ticket-booking-system',
          timestamp: '2026-05-10T08:00:00.000Z',
        },
      },
    },
  })
  healthCheck() {
    return {
      success: true,
      data: {
        status: 'ok',
        service: 'event-ticket-booking-system',
        timestamp: new Date().toISOString(),
      },
    };
  }
}
