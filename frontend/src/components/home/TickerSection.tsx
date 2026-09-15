'use client';

import React from 'react';

const TICKER_ITEMS = [
  "🇬🇧 UK · 🇳🇬 NIGERIA · 🇬🇭 GHANA · 🇰🇪 KENYA · 🇿🇦 SOUTH AFRICA · 🇦🇪 UAE",
  "ZOOPLA ALTO INTEGRATION",
  "OPEN BANKING · STRIPE · PAYSTACK",
  "KIKI AI · AUTOMATED MAINTENANCE",
  "E-SIGNING · BLOCKCHAIN VERIFIED",
  "IOS & ANDROID IN TESTING"
];

export const TickerSection: React.FC = () => {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="tk-track">
        {/* Render twice for seamless loop */}
        {[1, 2].map((group) => (
          <React.Fragment key={`group-${group}`}>
            {TICKER_ITEMS.map((item, index) => (
              <span key={`${group}-${index}`} className="tk-item">
                <span className="tk-dot" />
                {item}
              </span>
            ))}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
