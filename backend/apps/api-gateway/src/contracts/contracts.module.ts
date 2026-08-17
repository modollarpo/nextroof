import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ContractsController } from './contracts.controller';

import { ContractsService } from './contracts.service';

import { HandshakeService } from './handshake.service';

import { KafkaModule } from '../kafka/kafka.module';

import { NotificationsModule } from '../notifications/notifications.module';

import { RegionModule } from '../region/region.module';

import { Contract, ContractSignature, ContractTemplate, ContractVersion } from './contracts.entities';

import { Handshake } from '../common/entities/entities';

@Module({
  imports: [    TypeOrmModule.forFeature([Contract, ContractSignature, ContractTemplate, ContractVersion, Handshake]),    KafkaModule,    NotificationsModule,    RegionModule,  ],  controllers: [ContractsController],  providers: [ContractsService, HandshakeService],  exports: [ContractsService, HandshakeService],})
export class ContractsModule {}