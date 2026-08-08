import { Module } from '@nestjs/common';
import { BuildingSafetyController } from './building-safety.controller';
import { BuildingSafetyService } from './building-safety.service';

@Module({
  controllers: [BuildingSafetyController],
  providers:   [BuildingSafetyService],
  exports:     [BuildingSafetyService],
})
export class BuildingSafetyModule {}
