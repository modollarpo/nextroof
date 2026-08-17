import * as crypto from 'crypto';

/** Google OAuth 2.0 — generates authorization URL (no googleapis dependency) */
export function googleAuthUrl(userId: string): string {
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
    redirect_uri: process.env.GOOGLE_OAUTH_REDIRECT_URI ?? '',
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.readonly',
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/** Google OAuth 2.0 — exchange authorization code for tokens */
export async function googleExchangeCode(code: string): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  const resp = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_OAUTH_CLIENT_ID ?? '',
      client_secret: process.env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
      redirect_uri: process.env.GOOGLE_OAUTH_REDIRECT_URI ?? '',
      grant_type: 'authorization_code',
    }),
  });
  if (!resp.ok) {
    throw new Error(`Google token exchange failed: ${resp.status}`);
  }
  return resp.json() as Promise<any>;
}

/** Microsoft OAuth 2.0 — generates authorization URL */
export function microsoftAuthUrl(userId: string): string {
  const params = new URLSearchParams({
    client_id: process.env.MICROSOFT_OAUTH_CLIENT_ID ?? '',
    response_type: 'code',
    redirect_uri: process.env.MICROSOFT_OAUTH_REDIRECT_URI ?? '',
    scope: 'https://graph.microsoft.com/.default offline_access',
    state: crypto.randomUUID(),
  });
  return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`;
}

/** Microsoft OAuth 2.0 — exchange authorization code for tokens */
export async function microsoftExchangeCode(code: string): Promise<{ access_token: string; refresh_token?: string; expires_in?: number }> {
  const resp = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.MICROSOFT_OAUTH_CLIENT_ID ?? '',
      client_secret: process.env.MICROSOFT_OAUTH_CLIENT_SECRET ?? '',
      redirect_uri: process.env.MICROSOFT_OAUTH_REDIRECT_URI ?? '',
      grant_type: 'authorization_code',
    }),
  });
  if (!resp.ok) {
    throw new Error(`Microsoft token exchange failed: ${resp.status}`);
  }
  return resp.json() as Promise<any>;
}

/** Shared callback handler — used by controller */
export async function oauthCallback(userId: string, provider: string, query: any): Promise<any> {
  const code = query.code;
  if (!code) {
    return { error: 'Authorization code not provided' };
  }

  if (provider === 'google') {
    const tokens = await googleExchangeCode(code);
    return {
      redirectUrl: '/dashboard/calendar?provider=google&status=connected',
      tokens,
    };
  }

  if (provider === 'microsoft') {
    const tokens = await microsoftExchangeCode(code);
    return {
      redirectUrl: '/dashboard/calendar?provider=microsoft&status=connected',
      tokens,
    };
  }

  return { error: 'Unknown provider' };
}
