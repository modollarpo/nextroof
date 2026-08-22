import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { MtdComplianceController } from './mtd-compliance.controller';
import { MtdAliasController } from './mtd-alias.controller';
import { MtdComplianceService } from './mtd-compliance.service';
import { DigitalRecordService } from './digital-record.service';
import { QuarterlySchedulerService } from './quarterly-scheduler.service';
import { KafkaModule } from '../kafka/kafka.module';
import { MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog, DigitalRecord, QuarterlyDeadline } from './mtd-compliance.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';
import { HmrcModule } from './hmrc/hmrc.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage, MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog, DigitalRecord, QuarterlyDeadline]),
    ScheduleModule.forRoot(),
    AiModule,
    KafkaModule,
    HmrcModule,
  ],
  controllers: [MtdComplianceController, MtdAliasController],
  providers: [MtdComplianceService, DigitalRecordService, QuarterlySchedulerService],
  exports: [MtdComplianceService, DigitalRecordService, QuarterlySchedulerService],
})
export class MtdComplianceModule {}
