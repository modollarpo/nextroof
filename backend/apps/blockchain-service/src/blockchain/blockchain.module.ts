import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { BlockchainService } from './blockchain.service';

import { BlockchainController } from './blockchain.controller';

import { KafkaModule } from '../kafka/kafka.module';

import { TitleAnchor, VerificationRequest, Property } from '../common/entities/entities';

import { StorageModule } from '../common/storage/storage.module';

@Module({
  imports: [TypeOrmModule.forFeature([TitleAnchor, VerificationRequest, Property]), KafkaModule, StorageModule],
  controllers: [BlockchainController],
  providers: [BlockchainService],
  exports: [BlockchainService],
})
export class BlockchainModule {}