import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContractorsService } from './contractors.service';
import { ContractorsController } from './contractors.controller';
import { KafkaModule } from '../kafka/kafka.module';
import { Contractor, Job } from '../common/entities/entities';

@Module({
  imports: [TypeOrmModule.forFeature([Contractor, Job,
        
  ]), KafkaModule],
  controllers: [ContractorsController],
  providers: [ContractorsService],
  exports: [ContractorsService],
})
export class ContractorsModule {}

