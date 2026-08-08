import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { KikiController } from './kiki.controller';
import { KikiService } from './kiki.service';
import { KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice, Property, Lead, Tenancy, Transaction } from '../common/entities/entities';
import { KafkaModule } from '../kafka/kafka.module';
import { AiTrainingModule } from '../ai-training/ai-training.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([KikiPrediction, FraudAlert, KikiContentGeneration, KikiDynamicPrice, Property, Lead, Tenancy, Transaction]),
    KafkaModule,
    AiTrainingModule,
    ScheduleModule.forRoot(),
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
  providers: [KikiService],
  exports: [KikiService],
})
export class KikiModule {}
