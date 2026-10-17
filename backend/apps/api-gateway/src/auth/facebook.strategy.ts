import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-facebook';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FacebookStrategy extends PassportStrategy(Strategy, 'facebook') {
  private readonly logger = new Logger(FacebookStrategy.name);
  constructor(config: ConfigService) {
    const clientId = config.get('FACEBOOK_CLIENT_ID') || config.get('FACEBOOK_APP_ID');
    const clientSecret = config.get('FACEBOOK_CLIENT_SECRET') || config.get('FACEBOOK_APP_SECRET');
    super({
      clientID: clientId || 'disabled',
      clientSecret: clientSecret || 'disabled',
      callbackURL: config.get('FACEBOOK_CALLBACK_URL', 'https://api.nextroof.co.uk/api/v1/auth/facebook/callback'),
      scope: ['email'],
      profileFields: ['id', 'emails', 'name', 'picture.type(large)'],
    });
    if (!clientId || !clientSecret) {
      this.logger.warn('Facebook OAuth not configured — strategy disabled');
    }
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: (err: any, user?: any) => void,
  ): Promise<void> {
    const { emails, photos, name, id } = profile;
    const user = {
      facebookId: id,
      email: emails?.[0]?.value,
      firstName: name?.givenName,
      lastName: name?.familyName,
      avatarUrl: photos?.[0]?.value,
      accessToken,
    };
    done(null, user);
  }
}
