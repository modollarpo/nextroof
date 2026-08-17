import { GdprController } from './gdpr.controller';

import { GdprService } from './gdpr.service';

import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { JwtModule } from '@nestjs/jwt';

import { PassportModule } from '@nestjs/passport';

import { ConfigModule, ConfigService } from '@nestjs/config';

import { AuthService } from './auth.service';

import { AuthController } from './auth.controller';

import { UsersController } from './users.controller';

import { GoogleStrategy } from './google.strategy';

import { KafkaModule } from '../kafka/kafka.module';

import { Agency, User, RefreshToken } from '../common/entities/entities';

import { RegionModule } from '../region/region.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Global } from '@nestjs/common';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Agency, User, RefreshToken]),
    PassportModule.register({ defaultStrategy: 'jwt' }),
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
  providers: [AuthService, GdprService, GoogleStrategy],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}