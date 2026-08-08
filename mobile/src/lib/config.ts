// Central runtime config for the mobile app.
// EXPO_PUBLIC_* values are inlined by the EAS build; fallbacks keep local dev working.

export const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'https://api.nextroof.co.uk/api/v1';

export const API_ORIGIN = (() => {
  try { return new URL(API_BASE).origin; } catch { return 'https://api.nextroof.co.uk'; }
})();

export const WEB_URL = process.env.EXPO_PUBLIC_APP_URL ?? 'https://nextroof.co.uk';

export const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? 'https://api.nextroof.co.uk';
