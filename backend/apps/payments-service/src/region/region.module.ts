import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RegionService } from './region.service';
import { RegionController } from './region.controller';
import { RegionProfileEntity, TaxRuleEntity } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([RegionProfileEntity, TaxRuleEntity])],
  controllers: [RegionController],
  providers: [RegionService],
  exports: [RegionService],
})
export class RegionModule {}
