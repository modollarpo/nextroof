import { Module, forwardRef } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { KikiController } from './kiki.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    forwardRef(() => AuthModule),
    ClientsModule.registerAsync([
      {
        name: 'KIKI_SERVICE',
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
  controllers: [KikiController],
})
export class KikiModule {}
