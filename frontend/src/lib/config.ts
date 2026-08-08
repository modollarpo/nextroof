// Central runtime config for domains & environment-derived values.
// NEXT_PUBLIC_* values are inlined at build time by the deploy pipeline;
// fallbacks keep local dev working. Import from here instead of hardcoding URLs.

export const APP_NAME = 'NextRoof';

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://nextroof.co.uk';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'https://api.nextroof.co.uk/api/v1').replace(/\/+$/, '');

export const API_ORIGIN = process.env.NEXT_PUBLIC_API_ORIGIN ?? (() => {
  try { return new URL(API_URL).origin; } catch { return 'https://api.nextroof.co.uk'; }
})();

export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? (() => {
  const api = API_ORIGIN;
  try {
    const u = new URL(api);
    u.protocol = u.protocol === 'http:' ? 'ws:' : 'wss:';
    return u.toString().replace(/\/+$/, '');
  } catch { return 'wss://api.nextroof.co.uk'; }
})();

export const CDN_URL = process.env.NEXT_PUBLIC_CDN_URL ?? 'https://cdn.nextroof.co.uk';

export function clientOrigin(): string {
  return typeof window !== 'undefined' ? window.location.origin : SITE_URL;
}
