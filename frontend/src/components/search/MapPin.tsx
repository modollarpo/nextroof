'use client';

import { DEFAULT_CURRENCY } from '@/lib/currency';

interface MapPinProps {
  price: number;
  currency?: string;
  hovered?: boolean;
  clustered?: boolean;
  clusterCount?: number;
  onClick?: () => void;
}

function formatPrice(price: number, currency = DEFAULT_CURRENCY): string {
  const symbols: Record<string, string> = { GBP: '£', NGN: '₦', GHS: '₵', KES: 'KSh', ZAR: 'R', USD: '$' };
  const sym = symbols[currency] ?? currency;
  if (price >= 1_000_000) return `${sym}${(price / 1_000_000).toFixed(1)}M`;
  if (price >= 1_000)     return `${sym}${(price / 1_000).toFixed(0)}k`;
  return `${sym}${price}`;
}

export function MapPropertyPin({ price, currency = DEFAULT_CURRENCY, hovered = false, clustered = false, clusterCount = 0, onClick }: MapPinProps) {
  if (clustered) {
    return (
      <button
        onClick={onClick}
        aria-label={`${clusterCount} properties in this area`}
        className="relative flex items-center justify-center transition-transform duration-150 hover:scale-110 focus-visible:outline-none"
      >
        <div className="w-10 h-10 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg border-2 border-white"
          style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)), rgb(var(--nr-teal)))' }}>
          {clusterCount}
        </div>
        {/* Pin tail */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[6px] w-0 h-0"
          style={{ borderLeft: '5px solid transparent', borderRight: '5px solid transparent', borderTop: '6px solid rgb(var(--nr-navy))' }} />
      </button>
    );
  }

  return (
    <button
      onClick={onClick}
      aria-label={`Property priced at ${formatPrice(price, currency)}`}
      className={`relative flex items-center justify-center transition-all duration-150 hover:scale-105 hover:z-10 focus-visible:outline-none ${hovered ? 'scale-110 z-10' : ''}`}
    >
      <div className={`px-2.5 py-1 rounded-full text-xs font-bold shadow-md border whitespace-nowrap transition-all duration-150 ${
        hovered
          ? 'bg-[rgb(var(--nr-navy))] text-white border-transparent shadow-lg'
          : 'bg-white text-[rgb(var(--nr-navy))] border-[rgb(var(--nr-teal))]'
      }`}>
        {formatPrice(price, currency)}
      </div>
      {/* Pin tail */}
      <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-[6px] w-0 h-0 transition-all duration-150`}
        style={{
          borderLeft: '4px solid transparent',
          borderRight: '4px solid transparent',
          borderTop: `5px solid ${hovered ? 'rgb(var(--nr-navy))' : 'rgb(var(--nr-teal))'}`,
        }} />
    </button>
  );
}
