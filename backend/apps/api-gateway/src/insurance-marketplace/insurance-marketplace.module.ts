import { Module } from '@nestjs/common';
import { InsuranceMarketplaceController } from './insurance-marketplace.controller';
import { InsuranceMarketplaceService } from './insurance-marketplace.service';

@Module({
  controllers: [InsuranceMarketplaceController],
  providers:   [InsuranceMarketplaceService],
  exports:     [InsuranceMarketplaceService],
})
export class InsuranceMarketplaceModule {}
