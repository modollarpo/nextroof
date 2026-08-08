import { Module } from '@nestjs/common';
import { DepositProtectionController } from './deposit-protection.controller';
import { DepositProtectionService } from './deposit-protection.service';

@Module({
  controllers: [DepositProtectionController],
  providers:   [DepositProtectionService],
  exports:     [DepositProtectionService],
})
export class DepositProtectionModule {}
