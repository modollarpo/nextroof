'use client';

import React from 'react';
import Link from 'next/link';

const MARKETS = [
  { flag: '🇬🇧', code: 'GB', name: 'United Kingdom', cur: '£ GBP', link: '/search?region=GB' },
  { flag: '🇳🇬', code: 'NG', name: 'Nigeria', cur: '₦ NGN', link: '/search?region=NG' },
  { flag: '🇬🇭', code: 'GH', name: 'Ghana', cur: '₵ GHS', link: '/search?region=GH' },
  { flag: '🇰🇪', code: 'KE', name: 'Kenya', cur: 'KSh KES', link: '/search?region=KE' },
  { flag: '🇿🇦', code: 'ZA', name: 'South Africa', cur: 'R ZAR', link: '/search?region=ZA' },
  { flag: '🇦🇪', code: 'AE', name: 'UAE', cur: 'د.إ AED', link: '/search?region=AE' }
];

export const GlobalReach: React.FC = () => {
  return (
    <section className="sec sec-alt" id="markets">
      <div className="w">
        <div className="rv flex flex-col items-center text-center">
          <div className="lbl justify-center mx-auto">Global footprint</div>
          <h2 className="h2 mx-auto">Built for a<br />borderless world.</h2>
          <p className="sub mx-auto">
            Manage assets across multiple continents with local compliance and currency settlement.
          </p>
        </div>
        
        <div className="mkg">
          {MARKETS.map((m, i) => (
            <Link key={m.code} href={m.link} className={`mk rv d${(i % 3) + 1}`} style={{ textDecoration: 'none' }}>
              <div className="text-2xl mb-1">{m.flag}</div>
              <div className="mk-code">{m.code}</div>
              <div className="mk-name">{m.name}</div>
              <div className="mk-cur">{m.cur}</div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export const MarketChips: React.FC = () => (
  <div className="reg-strip">
    <div className="w reg-in">
      <div className="reg-lbl">MARKETS:</div>
      {MARKETS.map(m => (
        <Link key={m.code} href={m.link} className="reg-chip" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span>{m.flag}</span>
          <span>{m.name}</span>
        </Link>
      ))}
    </div>
  </div>
);
