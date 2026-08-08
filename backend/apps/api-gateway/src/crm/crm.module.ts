import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { Lead, Client, Viewing, Offer, SaleProgression, Communication, Property, User } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Lead, Client, Viewing, Offer, SaleProgression, Communication, Property, User]),
    KafkaModule,
  ],
  controllers: [CrmController],
  providers: [CrmService],
  exports: [CrmService],
})
export class CrmModule {}
