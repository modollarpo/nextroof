import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Subscription } from './subscription.entities';
import { EntitlementService } from './entitlement.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Subscription])],
  providers: [EntitlementService],
  exports: [EntitlementService],
})
export class EntitlementModule {}
