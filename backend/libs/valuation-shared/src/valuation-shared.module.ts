import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Hpi } from './lib/hpi.entity';
import { HpiService } from './lib/hpi.service';
import { RegisteredLeasesService } from './lib/registered-leases.service';
import { PricePaidService } from './lib/price-paid.service';
import { HttpModule } from '@nestjs/axios';

@Module({
  imports: [
    TypeOrmModule.forFeature([Hpi]),
    HttpModule,
  ],
  providers: [
    HpiService,
    RegisteredLeasesService,
    PricePaidService,
  ],
  exports: [
    HpiService,
    RegisteredLeasesService,
    PricePaidService,
  ],
})
export class ValuationSharedModule {}
