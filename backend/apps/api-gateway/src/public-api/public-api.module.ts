import { Module } from '@nestjs/common';
import { PublicApiController } from './public-api.controller';
import { PublicApiService } from './public-api.service';
import { PublicApiGuard } from './public-api.guard';

@Module({
  controllers: [PublicApiController],
  providers:   [PublicApiService, PublicApiGuard],
  exports:     [PublicApiService, PublicApiGuard],
})
export class PublicApiModule {}
