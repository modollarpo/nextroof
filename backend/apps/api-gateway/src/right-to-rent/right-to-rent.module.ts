import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RightToRentController } from './right-to-rent.controller';
import { RightToRentService } from './right-to-rent.service';
import { RightToRentCheck } from '../common/entities/entities';
import { VerificationModule } from '../verification/verification.module';

@Module({
  imports: [TypeOrmModule.forFeature([RightToRentCheck]), VerificationModule],
  controllers: [RightToRentController],
  providers:   [RightToRentService],
  exports:     [RightToRentService],
})
export class RightToRentModule {}
