import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MewsController } from './mews.controller';
import { MewsWebhookController } from './mews-webhook.controller';
import { MewsService } from './mews.service';
import { MewsAdapter } from './mews.adapter';
import { Property, Media } from '../../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Property, Media]),
  ],
  controllers: [MewsController, MewsWebhookController],
  providers: [MewsService, MewsAdapter],
  exports: [MewsService, MewsAdapter],
})
export class MewsModule {}
