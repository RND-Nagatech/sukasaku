import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import helmet from 'helmet';
import * as cookieParser from 'cookie-parser';
import { existsSync, readFileSync } from 'fs';
import { AppModule } from './app.module';

async function bootstrap() {
  const httpsEnabled = process.env.HTTPS_ENABLED === 'true';
  const httpsCertPath = process.env.HTTPS_CERT_PATH || '/home/nodeapp/cert/certificate.crt';
  const httpsKeyPath = process.env.HTTPS_KEY_PATH || '/home/nodeapp/cert/private.key';

  const canUseHttps = httpsEnabled && existsSync(httpsCertPath) && existsSync(httpsKeyPath);
  const app = await NestFactory.create(AppModule, canUseHttps
    ? {
        httpsOptions: {
          cert: readFileSync(httpsCertPath),
          key: readFileSync(httpsKeyPath),
          // Keep full chain support when CA bundle exists.
          ca: process.env.HTTPS_CA_PATH && existsSync(process.env.HTTPS_CA_PATH)
            ? readFileSync(process.env.HTTPS_CA_PATH)
            : undefined,
        },
      }
    : undefined);
  const config = app.get(ConfigService);

  app.use(helmet());
  app.use(cookieParser());
  const frontendOriginRaw = config.get<string>('FRONTEND_ORIGIN', 'http://192.168.1.8:5173');
  const allowedOrigins = frontendOriginRaw.split(',').map((x) => x.trim()).filter(Boolean);
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`), false);
    },
    credentials: true,
  });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Personal Finance API')
    .setDescription('API for finance tracker')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  const port = config.get<number>('PORT', 3000);
  await app.listen(port);

  const protocol = canUseHttps ? 'https' : 'http';
  const mode = canUseHttps ? 'HTTPS enabled' : 'HTTP fallback';
  console.log(`[bootstrap] ${mode} - ${protocol}://0.0.0.0:${port}`);
}

bootstrap();
