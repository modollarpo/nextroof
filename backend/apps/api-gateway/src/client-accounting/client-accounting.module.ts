import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { ClientAccountingController } from './client-accounting.controller';

import { ClientAccountingService } from './client-accounting.service';

import { KafkaModule } from '../kafka/kafka.module';

import { ClientLedger, ClientLedgerEntry, Invoice, ClientStatement } from './client-accounting.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([ClientLedger, ClientLedgerEntry, Invoice, ClientStatement,]),    KafkaModule,    ScheduleModule,  ],  controllers: [ClientAccountingController],  providers: [ClientAccountingService],  exports: [ClientAccountingService],})
export class ClientAccountingModule {}