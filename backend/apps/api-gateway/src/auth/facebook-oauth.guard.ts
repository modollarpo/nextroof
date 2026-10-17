import { ExecutionContext, Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class FacebookOAuthGuard extends AuthGuard('facebook') {
  constructor(private readonly config: ConfigService) {
    super();
  }

  /**
   * Facebook can call the callback with an error (user denied access, expired
   * or already-used code, invalid state…). The default guard turns that into a
   * 500/401 JSON response. Instead, send the user back to the app's OAuth
   * callback route with an `error` param so the UI can show a friendly message.
   */
  handleRequest(err: any, user: any, info: any, context: ExecutionContext): any {
    if (err || !user) {
      const res = context.switchToHttp().getResponse();
      const appUrl = this.config.get<string>('APP_URL', 'https://app.nextroof.co.uk');
      const reason = info?.message || err?.message || 'facebook_login_failed';
      res.redirect(`${appUrl}/auth/callback?error=${encodeURIComponent(reason)}&method=facebook`);
      return null as any;
    }
    return user;
  }
}
