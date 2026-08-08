import { Module } from '@nestjs/common';
import { RightToRentController } from './right-to-rent.controller';
import { RightToRentService } from './right-to-rent.service';

@Module({
  controllers: [RightToRentController],
  providers:   [RightToRentService],
  exports:     [RightToRentService],
})
export class RightToRentModule {}
