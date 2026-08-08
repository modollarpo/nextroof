import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { BlockchainServiceModule } from './blockchain-service.module';
import { Logger } from '@nestjs/common';
import { setupApplicationInsights } from './appinsights.bootstrap';

async function bootstrap() {
  setupApplicationInsights();

  const logger = new Logger('BlockchainService');

  const redisUrl = new URL(process.env.REDIS_URL || 'redis://localhost:6379');
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    BlockchainServiceModule,
    {
      transport: Transport.REDIS,
      options: {
        host: redisUrl.hostname,
        port: parseInt(redisUrl.port, 10) || 6379,
        password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
        tls: redisUrl.protocol === 'rediss:' ? {} : undefined,
      },
    },
  );

  await app.listen();
  logger.log('Blockchain microservice is listening on Redis transport');
}
bootstrap();
