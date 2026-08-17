import { Module } from '@nestjs/common';
import { RentCollectionController } from './rent-collection.controller';
import { RentCollectionWebhookController } from './rent-collection-webhook.controller';
import { RentCollectionService } from './rent-collection.service';

@Module({
  controllers: [RentCollectionController, RentCollectionWebhookController],
  providers:   [RentCollectionService],
  exports:     [RentCollectionService],
})
export class RentCollectionModule {}
