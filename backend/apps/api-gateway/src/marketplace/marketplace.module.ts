import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MarketplaceService } from './marketplace.service';
import { MarketplaceController } from './marketplace.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { Integration, AgencyIntegration } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([Integration, AgencyIntegration,
        
  ]), KafkaModule],
  controllers: [MarketplaceController],
  providers: [MarketplaceService],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}

