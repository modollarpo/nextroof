import { Module, forwardRef } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { AuthModule } from '../auth/auth.module';
import { ObUsageModule } from '../ob-usage/ob-usage.module';

@Module({
  imports: [
    ClientsModule.registerAsync([
      {
        name: 'PAYMENTS_SERVICE',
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
    forwardRef(() => AuthModule),
    ObUsageModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
})
export class PaymentsModule {}
