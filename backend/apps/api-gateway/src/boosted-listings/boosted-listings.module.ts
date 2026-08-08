import { Module } from '@nestjs/common';
import { BoostedListingsService } from './boosted-listings.service';
import { BoostedListingsController } from './boosted-listings.controller';
import { KafkaModule } from '../kafka/kafka.module';
@Module({ imports:[KafkaModule,
        
  ], controllers:[BoostedListingsController], providers:[BoostedListingsService], exports:[BoostedListingsService] })
export class BoostedListingsModule {}

