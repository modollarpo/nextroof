import { Module } from '@nestjs/common';
import { DepositProtectionController } from './deposit-protection.controller';
import { DepositProtectionService } from './deposit-protection.service';
import { DpsClientService } from './dps/dps-client.service';

@Module({
  controllers: [DepositProtectionController],
  providers: [DepositProtectionService, DpsClientService],
  exports: [DepositProtectionService, DpsClientService],
})
export class DepositProtectionModule {}
