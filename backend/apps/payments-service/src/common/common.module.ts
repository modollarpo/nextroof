import { Global, Module } from '@nestjs/common';
import { AuditService } from './services/audit.service';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from './entities/entities';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule, ConfigService } from '@nestjs/config';

@Global()  // Makes AuditService and JwtModule available in every module without explicit import
@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow('JWT_SECRET'),
        signOptions: { expiresIn: '15m' },
      }),
    })
  ],
  providers: [AuditService],
  exports:   [AuditService, JwtModule],
})
export class CommonModule {}