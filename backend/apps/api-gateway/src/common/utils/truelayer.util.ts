import { ConfigService } from '@nestjs/config';

export function trueLayerAuthBase(config: ConfigService): string {
  return config.get('TRUELAYER_ENV', 'sandbox') === 'production'
    ? 'https://auth.truelayer.com'
    : 'https://auth.truelayer-sandbox.com';
}

export function trueLayerApiBase(config: ConfigService): string {
  return config.get('TRUELAYER_ENV', 'sandbox') === 'production'
    ? 'https://api.truelayer.com'
    : 'https://api.truelayer-sandbox.com';
}

export function trueLayerRedirectUri(config: ConfigService, fallbackPath = 'open-banking/callback'): string {
  const override = config.get<string>('TRUELAYER_REDIRECT_URI');
  if (override) return override;
  const apiBase = config.get('API_URL', 'https://api.nextroof.co.uk').replace(/\/+$/, '');
  return `${apiBase}/api/v1/${fallbackPath}`;
}
