import { Module } from '@nestjs/common';
import { DirectoryService } from './directory.service';
import { DirectoryController, MarketContextController } from './directory.controller';

@Module({
  controllers: [DirectoryController, MarketContextController],
  providers: [DirectoryService],
  exports: [DirectoryService],
})
export class DirectoryModule {}
