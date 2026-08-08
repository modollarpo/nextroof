import { Module } from '@nestjs/common';
import { ReferralProgramController } from './referral-program.controller';
import { ReferralProgramService } from './referral-program.service';

@Module({
  controllers: [ReferralProgramController],
  providers:   [ReferralProgramService],
  exports:     [ReferralProgramService],
})
export class ReferralProgramModule {}
