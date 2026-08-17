import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CorporateOwnership } from '../common/entities/entities';
import { CcodService } from './ccod.service';
import { CcodController } from './ccod.controller';

@Module({
  imports: [TypeOrmModule.forFeature([CorporateOwnership])],
  controllers: [CcodController],
  providers: [CcodService],
  exports: [CcodService],
})
export class CcodModule {}
