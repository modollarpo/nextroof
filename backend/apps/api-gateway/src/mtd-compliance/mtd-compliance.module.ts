import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MtdComplianceController } from './mtd-compliance.controller';
import { MtdAliasController } from './mtd-alias.controller';
import { MtdComplianceService } from './mtd-compliance.service';
import { KafkaModule } from '../kafka/kafka.module';
import { MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog } from './mtd-compliance.entity';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';
import { HmrcModule } from './hmrc/hmrc.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage, MtdVatReturn, MtdIncomeTaxEstimate, MtdSubmissionLog]),
    AiModule,
    KafkaModule,
    HmrcModule,
  ],
  controllers: [MtdComplianceController, MtdAliasController],
  providers: [MtdComplianceService],
  exports: [MtdComplianceService],
})
export class MtdComplianceModule {}
