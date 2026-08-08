import { Global, Module } from '@nestjs/common';
import { AuditService } from './services/audit.service';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from './entities/entities';

@Global()  // Makes AuditService available in every module without explicit import
@Module({
  providers: [AuditService],
  exports:   [AuditService],
})
export class CommonModule {}