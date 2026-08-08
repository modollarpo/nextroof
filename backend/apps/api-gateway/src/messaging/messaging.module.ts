import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AppGateway } from './app.gateway';
import { MessagingService } from './messaging.service';
import { MessagingController } from './messaging.controller';
import { KafkaModule } from '../kafka/kafka.module';

@Module({
  imports: [
    KafkaModule,
    JwtModule.registerAsync({
      imports: [ConfigModule,
        
  ],
      inject:  [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret:       cfg.getOrThrow('JWT_SECRET'),
        signOptions:  { expiresIn: '15m' },
      }),
    }),
  ],
  controllers: [MessagingController],
  providers:   [AppGateway, MessagingService],
  exports:     [AppGateway, MessagingService],
})
export class MessagingModule {}

