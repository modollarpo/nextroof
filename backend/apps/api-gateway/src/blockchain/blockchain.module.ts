import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BlockchainController } from './blockchain.controller';
import { BlockchainService } from './blockchain.service';
import { AuthModule } from '../auth/auth.module';
import { forwardRef } from '@nestjs/common';

@Module({
  imports: [
    forwardRef(() => AuthModule),
    ClientsModule.registerAsync([
      {
        name: 'BLOCKCHAIN_SERVICE',
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (cfg: ConfigService) => {
          const redisUrl = new URL(cfg.getOrThrow<string>('REDIS_URL'));
          return {
            transport: Transport.REDIS,
            options: {
              host: redisUrl.hostname,
              port: parseInt(redisUrl.port, 10) || 6379,
              password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
              tls: redisUrl.protocol === 'rediss:' ? {} : undefined,
            },
          };
        },
      },
    ]),
  ],
  controllers: [BlockchainController],
  providers: [BlockchainService],
})
export class BlockchainModule {}
