'use client';

import React from 'react';
import Image from 'next/image';
import { Apple, PlayCircle, Search, Bell } from 'lucide-react';

const CHECKLIST = [
  "Role-based navigation for all 7 user types",
  "Pay rent, accept jobs, report issues — 3 taps",
  "Kiki AI insights, push notifications, messaging",
  "Works offline — syncs when you reconnect"
];

// Removed MockupLogo in favor of static SVG

export const AppPromotion: React.FC = () => {
  return (
    <section className="sec app-sec" id="app">
      <div className="app-glow" aria-hidden="true" />
      <div className="w">
        <div className="g2">
          <div>
            <div className="lbl" style={{ color: '#2DD4BF' }}>
              <span style={{ background: '#2DD4BF', width: '18px', height: '2px', borderRadius: '99px', display: 'inline-block', marginRight: '8px' }}></span>
              iOS & Android
            </div>
            <h2 className="h2 rv" style={{ color: '#fff' }}>Your entire property<br/>business. In your pocket.</h2>
            <p className="sub rv d1" style={{ color: 'rgba(255,255,255,.48)' }}>
              The full nextroof platform &mdash; every role, every workflow &mdash; available natively on iPhone and Android.
            </p>
            
            <div className="appf rv d2">
              {CHECKLIST.map((item, i) => (
                <div key={i} className="af">
                  <div className="afchk">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#2DD4BF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6L9 17l-5-5"/>
                    </svg>
                  </div>
                  {item}
                </div>
              ))}
            </div>

            <div className="sbtns rv d3">
              <a href="https://apps.apple.com/app/nextroof/id000000000" className="sbtn" target="_blank" rel="noopener noreferrer">
                <div className="sbtn-ic"><Apple size={22} /></div>
                <div>
                  <div className="sbtn-top">Download on the</div>
                  <div className="sbtn-main">App Store</div>
                </div>
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.nextroof.app" className="sbtn" target="_blank" rel="noopener noreferrer">
                <div className="sbtn-ic"><PlayCircle size={22} /></div>
                <div>
                  <div className="sbtn-top">Get it on</div>
                  <div className="sbtn-main">Google Play</div>
                </div>
              </a>
            </div>
          </div>
          
          <div className="rv d2 phwrap">
            <div className="phframe">
              {/* Dynamic Island */}
              <div className="phn"><div className="phpill" /></div>
              
              {/* Internal Screen (Dark Theme) */}
              <div className="phsc" style={{ height: '460px', display: 'flex', flexDirection: 'column' }}>
                {/* App Top Bar */}
                <div className="flex items-center justify-between px-1 mb-5">
                  <Image src="/logo.svg" alt="NextRoof" width={129} height={28} className="h-[28px] w-auto" />
                  <div className="flex gap-3" style={{ color: '#94A3B8' }}>
                    <Search size={16} />
                    <Bell size={16} />
                  </div>
                </div>

                {/* Hero Header */}
                <div className="phhd" style={{ marginBottom: '16px' }}>
                  <div className="phg">Good morning,</div>
                  <div className="phn2">James</div>
                </div>

                {/* Stats Row */}
                <div className="phkr" style={{ marginBottom: '16px' }}>
                  <div className="phk"><div className="phkv">12</div><div className="phkl">Hot Leads</div></div>
                  <div className="phk"><div className="phkv">5</div><div className="phkl">Viewings</div></div>
                </div>

                {/* Kiki AI Block */}
                <div className="phai" style={{ marginBottom: '16px' }}>
                  <div className="phail">Kiki AI</div>
                  <div className="phait">3 hot leads not contacted in 48h.</div>
                </div>

                {/* Condensed Activity */}
                <div style={{ padding: '0 4px', flex: 1 }}>
                  <div style={{ fontSize: '10px', fontWeight: 700, color: '#94A3B8', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '10px' }}>Recent</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {[
                      { t: 'Rent Received', d: 'Kensington Gardens', v: '£1.8k', c: '#10B981' },
                      { t: 'Viewing Booked', d: 'Maple Avenue', v: '14:30', c: '#3B82F6' }
                    ].map((item, i) => (
                      <div key={i} style={{ background: '#fff', borderRadius: '10px', padding: '8px', display: 'flex', alignItems: 'center', gap: '10px', border: '1px solid #E2E8F0' }}>
                        <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: `${item.c}15`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <div style={{ width: '5px', height: '5px', borderRadius: '50%', background: item.c }} />
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: '10px', fontWeight: 700, color: '#0F172A' }}>{item.t}</div>
                          <div style={{ fontSize: '8px', color: '#64748B' }}>{item.d}</div>
                        </div>
                        <div style={{ fontSize: '10px', fontWeight: 700, color: item.c }}>{item.v}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Bottom Nav */}
                <div style={{ marginTop: 'auto', background: '#fff', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'space-around', padding: '6px 0 10px' }}>
                  {[
                    { label: 'Home',     icon: 'M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 22V12h6v10', active: true },
                    { label: 'Props',    icon: 'M4 2h16a2 2 0 0 1 2 2v18H2V4a2 2 0 0 1 2-2zM9 22V12h6v10M9 7h1M14 7h1M9 12h1M14 12h1', active: false },
                    { label: 'Pipeline', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8', active: false },
                    { label: 'Profile',  icon: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8', active: false },
                  ].map((tab, i) => (
                    <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px' }}>
                      {tab.active && <div style={{ width: '14px', height: '2px', borderRadius: '99px', background: '#0E7490', marginBottom: '2px' }} />}
                      {!tab.active && <div style={{ height: '4px' }} />}
                      <div style={{ width: '22px', height: '22px', borderRadius: '5px', background: '#F8FAFC', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={tab.active ? '#0E7490' : '#94A3B8'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d={tab.icon} />
                        </svg>
                      </div>
                      <div style={{ fontSize: '7px', fontWeight: 600, color: tab.active ? '#0E7490' : '#94A3B8', letterSpacing: '0.02em' }}>{tab.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
