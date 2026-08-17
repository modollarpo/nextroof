import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VerificationController } from './verification.controller';
import { VerificationService } from './verification.service';
import { AiIdentityService } from './ai-identity.service';
import { VerifiedIdService } from './verified-id.service';
import { VerifiedIdController } from './verified-id.controller';
import { VerificationRecord } from './verification.entity';

@Module({
  imports: [HttpModule, TypeOrmModule.forFeature([VerificationRecord])],
  controllers: [VerificationController, VerifiedIdController],
  providers: [VerificationService, AiIdentityService, VerifiedIdService],
  exports: [VerificationService, AiIdentityService, VerifiedIdService],
})
export class VerificationModule {}
