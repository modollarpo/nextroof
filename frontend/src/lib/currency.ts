export const DEFAULT_CURRENCY = 'GBP';
export const DEFAULT_REGION = 'GB';

export const CURRENCY_SYMBOLS: Record<string, string> = {
  GBP: '\u00A3', USD: '$', EUR: '\u20AC', NGN: '\u20A6', GHS: '\u20B5',
  KES: 'KSh', ZAR: 'R', AED: '\u062F.\u0625', SAR: '\u0631.\u0633',
  INR: '\u20B9', CAD: 'C$', AUD: 'A$', MXN: 'MX$', BRL: 'R$',
  SEK: 'kr', NOK: 'kr', DKK: 'kr', PLN: 'z\u0142', CZK: 'K\u010D',
  HUF: 'Ft', ILS: '\u20AA', TWD: 'NT$', SGD: 'S$', HKD: 'HK$',
  KRW: '\u20A9', JPY: '\u00A5', CNY: '\u00A5', MYR: 'RM', IDR: 'Rp',
  THB: '\u0E3F', PHP: '\u20B1', VND: '\u20AB', PKR: '\u20A8',
  BDT: '\u09F3', LKR: 'Rs', XOF: 'CFA', XAF: 'CFA', GNF: 'FG',
  RWF: 'RF', BIF: 'FB',
};

export const CURRENCY_LOCALE: Record<string, string> = {
  GBP: 'en-GB', USD: 'en-US', EUR: 'de-DE', NGN: 'en-NG', GHS: 'en-GH',
  KES: 'en-KE', ZAR: 'en-ZA', AED: 'ar-AE', SAR: 'ar-SA',
  INR: 'en-IN', CAD: 'en-CA', AUD: 'en-AU', MXN: 'es-MX', BRL: 'pt-BR',
  SEK: 'sv-SE', NOK: 'nb-NO', DKK: 'da-DK', PLN: 'pl-PL', CZK: 'cs-CZ',
  HUF: 'hu-HU', ILS: 'he-IL', TWD: 'zh-TW', SGD: 'en-SG', HKD: 'en-HK',
  KRW: 'ko-KR', JPY: 'ja-JP', CNY: 'zh-CN', MYR: 'ms-MY', IDR: 'id-ID',
  THB: 'th-TH', PHP: 'en-PH', VND: 'vi-VN', PKR: 'ur-PK',
  BDT: 'bn-BD', LKR: 'si-LK', XOF: 'fr-FR', XAF: 'fr-CM', GNF: 'fr-FR',
  RWF: 'rw-RW', BIF: 'fr-BI',
};

export function formatCurrency(amount: number, currency: string): string {
  const symbol = CURRENCY_SYMBOLS[currency.toUpperCase()] ?? currency;
  return `${symbol}${Number(amount).toLocaleString()}`;
}

export function getUserCurrency(regionCode: string | undefined, preferences?: Record<string, any>): string {
  const pref = preferences?.currency;
  if (pref) return pref;
  const code = regionCode?.toUpperCase();
  if (!code) return DEFAULT_CURRENCY;
  const defaults: Record<string, string> = {
    GB: DEFAULT_CURRENCY, NG: 'NGN', GH: 'GHS', KE: 'KES', ZA: 'ZAR', AE: 'AED',
    US: 'USD', FR: 'EUR', DE: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR',
    SG: 'SGD', HK: 'HKD', IN: 'INR', JP: 'JPY', KR: 'KRW', CA: 'CAD',
    AU: 'AUD', MY: 'MYR', ID: 'IDR', TH: 'THB', PH: 'PHP',
  };
  return defaults[code] ?? DEFAULT_CURRENCY;
}