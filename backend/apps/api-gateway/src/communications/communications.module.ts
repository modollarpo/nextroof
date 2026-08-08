import { WhatsAppSchedulerService } from './whatsapp-scheduler.service';
import { Module, forwardRef } from '@nestjs/common';
import { CommunicationsService } from './communications.service';
import { CommunicationsController } from './communications.controller';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [CommunicationsController],
  providers: [CommunicationsService, WhatsAppSchedulerService],
  exports: [CommunicationsService, WhatsAppSchedulerService],
})
export class CommunicationsModule {}
