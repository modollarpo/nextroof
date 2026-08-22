import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  private readonly logger = new Logger(GoogleStrategy.name);
  constructor(config: ConfigService) {
    const clientId = config.get('GOOGLE_CLIENT_ID', '');
    const clientSecret = config.get('GOOGLE_CLIENT_SECRET', '');
    super({
      clientID:     clientId || 'disabled',
      clientSecret: clientSecret || 'disabled',
      callbackURL:  config.get('GOOGLE_CALLBACK_URL', 'https://api.nextroof.co.uk/api/v1/auth/google/callback'),
      scope: ['email', 'profile'],
    });
    if (!clientId || !clientSecret) {
      this.logger.warn('Google OAuth not configured — strategy disabled');
    }
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<void> {
    const { emails, photos, name, id } = profile;
    const user = {
      googleId:   id,
      email:      emails?.[0]?.value,
      firstName:  name?.givenName,
      lastName:   name?.familyName,
      avatarUrl:  photos?.[0]?.value,
      accessToken,
    };
    done(null, user);
  }
}
