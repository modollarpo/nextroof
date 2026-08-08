'use client';

import React from 'react';

const CAPABILITIES = [
  {
    title: 'E-Signing & Blockchain',
    description: 'Tenancy agreements, contractor contracts, and compliance certificates signed electronically and anchored to an immutable blockchain record. Every digital handshake is verifiable.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0E7490" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6"/>
      </svg>
    ),
    bg: 'rgba(14,116,144,.08)',
    delay: '0s'
  },
  {
    title: 'Compliance Engine',
    description: 'Gas safety, EPCs, HMO licences, electrical reports — tracked with automatic expiry alerts. Contractors booked to renew directly from the alert, no manual chasing.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
      </svg>
    ),
    bg: 'rgba(16,185,129,.08)',
    delay: '0.1s'
  },
  {
    title: 'Wallet & Open Banking',
    description: 'Rent collection, landlord payouts, contractor payments, and diaspora FX in one financial layer. Bank account verification via open banking replaces paper payslips entirely.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z"/>
      </svg>
    ),
    bg: 'rgba(139,92,246,.08)',
    delay: '0.2s'
  },
  {
    title: 'Real-time Messaging',
    description: 'Context-tagged conversations between every party. WhatsApp automation via 360dialog for rent reminders, maintenance updates, and viewing confirmations.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
    ),
    bg: 'rgba(245,158,11,.08)',
    delay: '0s'
  },
  {
    title: 'Developer Hub',
    description: 'Unit-by-unit inventory grid, absorption rate analytics, off-plan sales pipeline, and buyer journey management purpose-built for property developers and investors.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 2h16a2 2 0 0 1 2 2v18H2V4a2 2 0 0 1 2-2zM9 22V12h6v10M9 7h1M14 7h1M9 12h1M14 12h1"/>
      </svg>
    ),
    bg: 'rgba(59,130,246,.08)',
    delay: '0.1s'
  },
  {
    title: '6-Market Infrastructure',
    description: 'Local payment rails, currencies, and compliance. UK GDPR, Nigerian DPA, Kenyan DPA, and UAE PDPL all handled natively. One platform, six countries, zero configuration.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0E7490" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10A15.3 15.3 0 0 1 12 2z"/>
      </svg>
    ),
    bg: 'rgba(14,116,144,.08)',
    delay: '0.2s'
  }
];

export const PlatformCapabilities: React.FC = () => {
  return (
    <section className="sec" id="features">
      <div className="w">
        <div className="text-center mb-11 rv">
          <div className="lbl justify-center">Platform capabilities</div>
          <h2 className="h2 mx-auto">
            Everything to run<br/>a modern property business.
          </h2>
        </div>
        
        <div className="g3">
          {CAPABILITIES.map((cap, i) => (
            <div key={i} className={`fcard rv ${cap.delay !== '0s' ? `d${i % 3}` : ''}`}>
              <div className="ficon" style={{ background: cap.bg }}>
                {cap.icon}
              </div>
              <h3>{cap.title}</h3>
              <p>{cap.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
