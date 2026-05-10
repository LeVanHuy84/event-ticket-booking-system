import { Logger, ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { writeFileSync } from 'fs';
import { join } from 'path';
import { stringify } from 'yaml';

import { AppModule } from './app.module';

import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { ResponseInterceptor } from './common/interceptors/response.interceptor';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule);

  app.enableVersioning({
    type: VersioningType.URI,
  });

  app.setGlobalPrefix('api');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  app.useGlobalInterceptors(
    new RequestIdInterceptor(),
    new LoggingInterceptor(),
    new ResponseInterceptor(),
  );

  app.useGlobalFilters(new AllExceptionsFilter(logger));

  if (process.env.NODE_ENV === 'development') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Concert Ticket Booking API')
      .setDescription(
        'Simple OpenAPI spec for the startup-scale concert booking backend assignment.',
      )
      .setVersion('1.0.0')
      .addTag('Auth')
      .addTag('Concerts')
      .addTag('Bookings')
      .addTag('Vouchers')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
        'bearerAuth',
      )
      .build();

    const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig, {
      deepScanRoutes: true,
    });

    SwaggerModule.setup('api/docs', app, swaggerDocument, {
      swaggerOptions: {
        persistAuthorization: true,
      },
    });

    // Export swagger.yml
    const yamlDocument = stringify(swaggerDocument);

    writeFileSync(join(process.cwd(), 'swagger.yml'), yamlDocument, 'utf8');

    logger.log('Swagger YAML exported: swagger.yml');
  }

  await app.listen(process.env.PORT ?? 3000);

  console.log(`Application is running on: ${await app.getUrl()}`);

  if (process.env.NODE_ENV === 'development') {
    console.log(`Swagger docs available at: ${await app.getUrl()}/api/docs`);
  }
}

bootstrap();
