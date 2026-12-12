import { NestFactory } from '@nestjs/core';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import * as cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 5000);
  const corsOrigin = configService.get<string>(
    'CORS_ORIGIN',
    'http://localhost:3000',
  );

  // 1. Helmet HTTP Security Headers
  app.use(
    helmet({
      contentSecurityPolicy: false, // Disabled for REST API / external dev dashboard access
      crossOriginEmbedderPolicy: false,
      noSniff: true,
      hsts: { maxAge: 31536000, includeSubDomains: true },
    }),
  );

  // 2. Cookie Parser for HttpOnly refresh tokens
  app.use(cookieParser());

  // 3. CORS Configuration
  app.enableCors({
    origin: corsOrigin.includes(',')
      ? corsOrigin.split(',').map((o) => o.trim())
      : corsOrigin,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  // 4. Global API Prefix
  app.setGlobalPrefix('api');

  // 5. Strict DTO Validation (Blocks non-whitelisted mass-assignment properties)
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.listen(port);
  logger.log(`🚀 NestJS Server running with full security suite on: http://localhost:${port}/api`);
}

bootstrap();
