import { Injectable, Logger } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-linkedin-oauth2';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class LinkedInStrategy extends PassportStrategy(Strategy, 'linkedin') {
  private readonly logger = new Logger(LinkedInStrategy.name);
  constructor(config: ConfigService) {
    const clientId = config.get('LINKEDIN_CLIENT_ID', '');
    const clientSecret = config.get('LINKEDIN_CLIENT_SECRET', '');
    super({
      clientID: clientId || 'disabled',
      clientSecret: clientSecret || 'disabled',
      callbackURL: config.get('LINKEDIN_CALLBACK_URL', 'https://api.nextroof.co.uk/api/v1/auth/linkedin/callback'),
      scope: ['openid', 'profile', 'email'],
      state: false,
    });

    // Override the broken v1 profile fetch with LinkedIn's OpenID Connect v2 userinfo endpoint
    this.constructor.prototype.userProfile = function (accessToken: string, done: (err: any, user?: any) => void) {
      const https = require('https');
      const req = https.get({
        hostname: 'api.linkedin.com',
        path: '/v2/userinfo',
        headers: { Authorization: `Bearer ${accessToken}` },
      }, (res: any) => {
        let body = '';
        res.on('data', (chunk: string) => { body += chunk; });
        res.on('end', () => {
          if (res.statusCode !== 200) {
            return done(new Error(`LinkedIn userinfo returned ${res.statusCode}: ${body}`));
          }
          try {
            const data = JSON.parse(body);
            const profile = {
              id: data.sub,
              displayName: data.name || `${data.given_name || ''} ${data.family_name || ''}`.trim(),
              name: { givenName: data.given_name, familyName: data.family_name },
              emails: data.email ? [{ value: data.email }] : [],
              photos: data.picture ? [{ value: data.picture }] : [],
              provider: 'linkedin',
            };
            done(null, profile);
          } catch (e) {
            done(e);
          }
        });
      });
      req.on('error', done);
    };
    if (!clientId || !clientSecret) {
      this.logger.warn('LinkedIn OAuth not configured — strategy disabled');
    }
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: (err: any, user?: any) => void,
  ): Promise<void> {
    const user = {
      linkedinId: profile.id,
      email:      profile.emails?.[0]?.value,
      firstName:  profile.name?.givenName,
      lastName:   profile.name?.familyName,
      avatarUrl:  profile.photos?.[0]?.value,
      accessToken,
      refreshToken,
    };
    this.logger.log(`LinkedIn OAuth success: ${user.email}`);
    done(null, user);
  }
}
