import { WhatsAppSchedulerService } from './whatsapp-scheduler.service';
import { Module, forwardRef } from '@nestjs/common';
import { CommunicationsService } from './communications.service';
import { CommunicationsController } from './communications.controller';
import { CloudflareEmailService } from './cloudflare-email.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [forwardRef(() => AuthModule)],
  controllers: [CommunicationsController],
  providers: [CommunicationsService, WhatsAppSchedulerService, CloudflareEmailService],
  exports: [CommunicationsService, WhatsAppSchedulerService, CloudflareEmailService],
})
export class CommunicationsModule {}
