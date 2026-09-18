import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ObUsageLog } from './ob-usage.entity';
import { ObUsageService } from './ob-usage.service';

@Module({
  imports: [TypeOrmModule.forFeature([ObUsageLog])],
  providers: [ObUsageService],
  exports: [ObUsageService],
})
export class ObUsageModule {}