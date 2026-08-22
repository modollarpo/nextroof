// ============================================================
// NextRoof Backend — NestJS Application
// backend/src/main.ts
//
// NOTE: For production structured JSON logging, add Pino:
//   npm install pino nestjs-pino
// And replace the Logger below with nestjs-pino integration.
// ============================================================
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, LogLevel, VersioningType, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import * as compression from 'compression';
import helmet from 'helmet';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { setupApplicationInsights } from './common/appinsights.bootstrap';
import { NestExpressApplication } from '@nestjs/platform-express';

async function bootstrap() {
  setupApplicationInsights();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: ['error', 'warn', 'log', 'debug'],
    rawBody: true,
  });

  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3000);
  const serviceName = config.get<string>('SERVICE_NAME', 'nextroof');

  // Security
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
      },
    },
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
  }));
  app.use(compression());

  // CORS
  app.enableCors({
    origin: config.get<string>('ALLOWED_ORIGINS', '').split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
    maxAge: 86400,
  });

  // Global pipes
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: true },
  }));

  // WebSocket adapter
  app.useWebSocketAdapter(new IoAdapter(app));

  // API versioning
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.setGlobalPrefix('api');

  // Swagger (non-production)
  if (config.get('NODE_ENV') !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle(`NextRoof — ${serviceName} Service`)
      .setDescription('Enterprise Property Platform API')
      .setVersion('3.0.0')
      .addBearerAuth()
      .addApiKey({ type: 'apiKey', name: 'X-API-Key', in: 'header' }, 'api-key')
      .addTag('Auth', 'Authentication & authorisation')
      .addTag('Properties', 'Property management & portal')
      .addTag('CRM', 'Agent CRM, leads & clients')
      .addTag('Payments', 'Wallets, transactions & virtual cards')
      .addTag('Tenancies', 'Tenancy management & rent')
      .addTag('Contracts', 'Digital Handshake & e-signatures')
      .addTag('Kiki', 'AI intelligence layer')
      .addTag('Region', 'Region Profile Engine')
      .addTag('Contractors', 'Contractor management')
      .addTag('Marketplace', 'Integration marketplace')
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: { persistAuthorization: true },
    });
  }

  await app.listen(port);
  const logger = new Logger('NextRoof');
  logger.log(`🏠 NextRoof ${serviceName} service running on port ${port}`);
  logger.log(`📚 Swagger docs: ${config.get('APP_URL', `http://localhost:${port}`).replace(/\/+$/, '')}/api/docs`);

  // One-time URL migration: fix broken storage.nextroof.co.uk URLs
  try {
    const { DataSource } = await import('typeorm');
    const ds = app.get(DataSource);
    const result = await ds.query(
      `UPDATE crm.media SET url = REPLACE(url, 'https://storage.nextroof.co.uk/', 'https://nextroofstagings1storage.blob.core.windows.net/property-images/') WHERE url LIKE '%storage.nextroof.co.uk%'`,
    );
    if (result[1] > 0) {
      logger.log(`🔄 Migrated ${result[1]} broken image URLs from storage.nextroof.co.uk to Azure Blob`);
    }
  } catch (e: any) {
    logger.warn('URL migration skipped: ' + e.message);
  }
}

bootstrap();