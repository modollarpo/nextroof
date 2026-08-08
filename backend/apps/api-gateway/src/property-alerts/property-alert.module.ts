import { Module } from '@nestjs/common';
import { PropertyAlertController } from './property-alert.controller';
import { PropertyAlertService } from './property-alert.service';
import { KafkaModule } from '../kafka/kafka.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports:     [KafkaModule, NotificationsModule],
  controllers: [PropertyAlertController],
  providers:   [PropertyAlertService],
  exports:     [PropertyAlertService],
})
export class PropertyAlertModule {}
