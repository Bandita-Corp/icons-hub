import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import {
  BadRequestException,
  ValidationPipe,
  type ValidationError,
} from '@nestjs/common';

function flattenValidationErrors(errors: ValidationError[]): string {
  return errors
    .flatMap((e) => Object.values(e.constraints ?? {}))
    .join('; ');
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const corsOrigins = (
    process.env.CORS_ORIGINS ??
    'http://localhost:5173,http://localhost:5175,http://localhost:3000'
  )
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      exceptionFactory: (errors: ValidationError[]) => {
        const message = flattenValidationErrors(errors) || 'Validation failed';
        const isPagination = /offset|limit/i.test(message);
        return new BadRequestException({
          message,
          code: isPagination ? 'INVALID_PAGINATION' : 'EMPTY_QUERY',
        });
      },
    }),
  );

  app.setGlobalPrefix('api');

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Icons Hub API running on http://localhost:${port}/api`);
  console.log(
    `Catalog contract: http://localhost:${port}/api/v1/icons/search?q=tomato`,
  );
}
bootstrap();
