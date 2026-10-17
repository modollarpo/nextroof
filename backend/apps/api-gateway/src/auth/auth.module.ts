import { GdprController } from './gdpr.controller';

import { GdprService } from './gdpr.service';

import { Module, Global, OnModuleInit, Injectable, Logger } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { JwtModule } from '@nestjs/jwt';

import { PassportModule } from '@nestjs/passport';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthService } from './auth.service';

import { AuthController } from './auth.controller';

import { UsersController } from './users.controller';

import { GoogleStrategy } from './google.strategy';
import { LinkedInStrategy } from './linkedin.strategy';
import { FacebookStrategy } from './facebook.strategy';

import { KafkaModule } from '../kafka/kafka.module';

import { Agency, User, RefreshToken } from '../common/entities/entities';

import { RegionModule } from '../region/region.module';
import { NotificationsModule } from '../notifications/notifications.module';

@Injectable()
class StrategyInitializer implements OnModuleInit {
  private readonly logger = new Logger(StrategyInitializer.name);
  constructor(
    private readonly google: GoogleStrategy,
    private readonly linkedin: LinkedInStrategy,
    private readonly facebook: FacebookStrategy,
  ) {}
  onModuleInit() {
    this.logger.log('Passport strategies registered: google, linkedin, facebook');
  }
}

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Agency, User, RefreshToken]),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.getOrThrow('JWT_SECRET'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
    KafkaModule,
    RegionModule,
    NotificationsModule,
  ],
  controllers: [AuthController, GdprController, UsersController],
  providers: [AuthService, GdprService, GoogleStrategy, LinkedInStrategy, FacebookStrategy, StrategyInitializer],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}