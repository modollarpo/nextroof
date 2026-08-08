import { Module } from '@nestjs/common';
import { KafkaProducerService, KafkaConsumerService } from './kafka-producer.service';

@Module({
  providers: [KafkaProducerService, KafkaConsumerService],
  exports: [KafkaProducerService, KafkaConsumerService],
})
export class KafkaModule {}
