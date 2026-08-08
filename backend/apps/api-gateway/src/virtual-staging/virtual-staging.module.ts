import { Module } from '@nestjs/common';
import { VirtualStagingController } from './virtual-staging.controller';
import { VirtualStagingService } from './virtual-staging.service';

@Module({
  controllers: [VirtualStagingController],
  providers:   [VirtualStagingService],
  exports:     [VirtualStagingService],
})
export class VirtualStagingModule {}
