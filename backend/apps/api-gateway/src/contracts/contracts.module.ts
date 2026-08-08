import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ContractsController } from './contracts.controller';

import { ContractsService } from './contracts.service';

import { KafkaModule } from '../kafka/kafka.module';

import { NotificationsModule } from '../notifications/notifications.module';

import { RegionModule } from '../region/region.module';

import { Contract, ContractSignature, ContractTemplate, ContractVersion } from './contracts.entities';

@Module({
  imports: [    TypeOrmModule.forFeature([Contract, ContractSignature, ContractTemplate, ContractVersion,]),    KafkaModule,    NotificationsModule,    RegionModule,  ],  controllers: [ContractsController],  providers: [ContractsService],  exports: [ContractsService],})
export class ContractsModule {}