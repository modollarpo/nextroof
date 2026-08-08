'use client';

import React from 'react';
import { ArrowRight, Search, Check, Shield, Star } from 'lucide-react';
import Link from 'next/link';

/* ─────────────────────────────────────────────
   Bespoke hero illustration: NextRoof platform
   – property card, AI score, global market flags,
     analytics bars, blockchain verification badge
───────────────────────────────────────────── */
const HeroIllustration: React.FC = () => (
  <svg
    viewBox="0 0 420 480"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="hero-svg"
    aria-hidden="true"
  >
    <defs>
      {/* gradients */}
      <linearGradient id="cardBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0C3B52" />
        <stop offset="100%" stopColor="#0B1F33" />
      </linearGradient>
      <linearGradient id="tealGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#0E7490" />
        <stop offset="100%" stopColor="#2DD4BF" />
      </linearGradient>
      <linearGradient id="barGrad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#0E7490" />
        <stop offset="100%" stopColor="#14B8A6" />
      </linearGradient>
      <linearGradient id="glowBg" x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#0E7490" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#0B1F33" stopOpacity="0" />
      </linearGradient>
      <filter id="softShadow" x="-10%" y="-10%" width="120%" height="130%">
        <feDropShadow dx="0" dy="8" stdDeviation="16" floodColor="#000" floodOpacity="0.35" />
      </filter>
      <filter id="glowFilter">
        <feGaussianBlur stdDeviation="6" result="blur" />
        <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
      </filter>
      <clipPath id="cardClip">
        <rect x="20" y="20" width="380" height="440" rx="20" />
      </clipPath>
    </defs>

    {/* ambient glow background */}
    <ellipse cx="210" cy="180" rx="200" ry="160" fill="url(#glowBg)" />

    {/* ── MAIN CARD ─────────────────────────────── */}
    <rect x="20" y="20" width="380" height="440" rx="20" fill="url(#cardBg)" filter="url(#softShadow)" />
    <rect x="20" y="20" width="380" height="440" rx="20" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
    {/* top shimmer line */}
    <rect x="20" y="20" width="380" height="1" rx="1" fill="url(#tealGrad)" opacity="0.4" />

    {/* ── HEADER ROW ────────────────────────────── */}
    {/* logo mark */}
    <rect x="40" y="40" width="32" height="32" rx="8" fill="url(#tealGrad)" opacity="0.9" />
    <text x="56" y="61" textAnchor="middle" fontSize="13" fontWeight="800" fill="white">N</text>
    <text x="88" y="52" fontSize="11" fontWeight="700" fill="rgba(255,255,255,0.9)" letterSpacing="-0.3">NextRoof</text>
    <text x="88" y="66" fontSize="9" fill="rgba(255,255,255,0.35)" letterSpacing="0.05em">PROPERTY DASHBOARD</text>

    {/* live badge */}
    <rect x="314" y="40" width="66" height="22" rx="11" fill="rgba(45,212,191,0.1)" stroke="rgba(45,212,191,0.25)" strokeWidth="1" />
    <circle cx="326" cy="51" r="3" fill="#2DD4BF">
      <animate attributeName="opacity" values="1;0.3;1" dur="1.8s" repeatCount="indefinite" />
    </circle>
    <text x="334" y="55" fontSize="8.5" fontWeight="700" fill="#2DD4BF" letterSpacing="0.06em">LIVE</text>

    {/* ── PROPERTY CARD ─────────────────────────── */}
    <rect x="40" y="84" width="340" height="110" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
    {/* property image placeholder */}
    <rect x="52" y="96" width="72" height="86" rx="10" fill="rgba(14,116,144,0.25)" />
    {/* building silhouette */}
    <rect x="66" y="128" width="12" height="42" rx="2" fill="rgba(45,212,191,0.5)" />
    <rect x="82" y="118" width="16" height="52" rx="2" fill="rgba(45,212,191,0.7)" />
    <rect x="102" y="108" width="10" height="62" rx="2" fill="rgba(45,212,191,0.4)" />
    {/* windows */}
    <rect x="69" y="132" width="6" height="5" rx="1" fill="rgba(255,255,255,0.5)" />
    <rect x="69" y="141" width="6" height="5" rx="1" fill="rgba(255,255,255,0.3)" />
    <rect x="85" y="122" width="6" height="5" rx="1" fill="rgba(255,255,255,0.5)" />
    <rect x="85" y="131" width="6" height="5" rx="1" fill="rgba(255,255,255,0.4)" />
    <rect x="85" y="140" width="6" height="5" rx="1" fill="rgba(255,255,255,0.3)" />

    {/* property details */}
    <text x="136" y="111" fontSize="12" fontWeight="700" fill="white">3-Bed Apartment</text>
    <text x="136" y="126" fontSize="9.5" fill="rgba(255,255,255,0.4)">Canary Wharf, London E14</text>
    <text x="136" y="148" fontSize="16" fontWeight="800" fill="white" letterSpacing="-0.5">£485,000</text>
    {/* tags */}
    <rect x="136" y="157" width="38" height="16" rx="8" fill="rgba(45,212,191,0.12)" stroke="rgba(45,212,191,0.25)" strokeWidth="0.8" />
    <text x="155" y="168" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2DD4BF">FOR SALE</text>
    <rect x="180" y="157" width="36" height="16" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
    <text x="198" y="168" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.5)">3 BEDS</text>
    <rect x="222" y="157" width="36" height="16" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" strokeWidth="0.8" />
    <text x="240" y="168" textAnchor="middle" fontSize="8" fill="rgba(255,255,255,0.5)">2 BATH</text>

    {/* verified badge */}
    <rect x="330" y="96" width="40" height="18" rx="9" fill="rgba(34,197,94,0.12)" stroke="rgba(34,197,94,0.25)" strokeWidth="0.8" />
    <text x="350" y="108" textAnchor="middle" fontSize="8" fontWeight="700" fill="#4ADE80">✓ VER</text>

    {/* ── KIKI AI SCORE ─────────────────────────── */}
    <rect x="40" y="206" width="160" height="90" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
    <rect x="40" y="206" width="160" height="1" rx="1" fill="url(#tealGrad)" opacity="0.5" />
    <text x="52" y="222" fontSize="8" fontWeight="800" fill="#2DD4BF" letterSpacing="0.1em">KIKI AI SCORE</text>
    {/* score arc background */}
    <circle cx="120" cy="262" r="28" stroke="rgba(255,255,255,0.06)" strokeWidth="8" fill="none" />
    <circle cx="120" cy="262" r="28"
      stroke="url(#tealGrad)" strokeWidth="8" fill="none"
      strokeDasharray="132" strokeDashoffset="20"
      strokeLinecap="round"
      transform="rotate(-90 120 262)"
    />
    <text x="120" y="258" textAnchor="middle" fontSize="14" fontWeight="800" fill="white">94</text>
    <text x="120" y="271" textAnchor="middle" fontSize="7.5" fill="rgba(255,255,255,0.4)">/ 100</text>
    <text x="120" y="286" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#2DD4BF">Excellent</text>

    {/* ── ANALYTICS BARS ────────────────────────── */}
    <rect x="212" y="206" width="148" height="90" rx="14" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
    <text x="224" y="222" fontSize="8" fontWeight="800" fill="rgba(255,255,255,0.4)" letterSpacing="0.1em">MARKET ACTIVITY</text>
    {/* bar chart */}
    {[
      { x: 228, h: 38, label: 'UK' },
      { x: 252, h: 28, label: 'NG' },
      { x: 276, h: 44, label: 'GH' },
      { x: 300, h: 22, label: 'KE' },
      { x: 324, h: 34, label: 'ZA' },
      { x: 348, h: 18, label: 'AE' },
    ].map(({ x, h, label }, i) => (
      <g key={i}>
        <rect x={x} y={280 - h} width="16" height={h} rx="4" fill="url(#barGrad)" opacity={0.55 + i * 0.07} />
        <text x={x + 8} y={290} textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.3)">{label}</text>
      </g>
    ))}

    {/* ── GLOBAL MARKETS ────────────────────────── */}
    <rect x="40" y="308" width="340" height="50" rx="12" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
    <text x="52" y="322" fontSize="7.5" fontWeight="700" fill="rgba(255,255,255,0.28)" letterSpacing="0.1em">ACTIVE MARKETS</text>
    {[
      { flag: '🇬🇧', cur: 'GBP', x: 60 },
      { flag: '🇳🇬', cur: 'NGN', x: 110 },
      { flag: '🇬🇭', cur: 'GHS', x: 160 },
      { flag: '🇰🇪', cur: 'KES', x: 210 },
      { flag: '🇿🇦', cur: 'ZAR', x: 260 },
      { flag: '🇦🇪', cur: 'AED', x: 310 },
    ].map(({ flag, cur, x }, i) => (
      <g key={i}>
        <text x={x + 16} y={344} textAnchor="middle" fontSize="16">{flag}</text>
        <text x={x + 16} y={354} textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.3)" letterSpacing="0.04em">{cur}</text>
      </g>
    ))}

    {/* ── BLOCKCHAIN VERIFICATION STRIP ─────────── */}
    <rect x="40" y="370" width="340" height="42" rx="12" fill="rgba(45,212,191,0.04)" stroke="rgba(45,212,191,0.12)" strokeWidth="1" />
    {/* chain link icon simulation */}
    <rect x="54" y="382" width="10" height="10" rx="3" stroke="rgba(45,212,191,0.6)" strokeWidth="1.5" fill="none" />
    <rect x="60" y="382" width="10" height="10" rx="3" stroke="rgba(45,212,191,0.6)" strokeWidth="1.5" fill="none" />
    <text x="80" y="389" fontSize="8.5" fontWeight="700" fill="rgba(45,212,191,0.8)">Blockchain-verified contracts</text>
    <text x="80" y="401" fontSize="7.5" fill="rgba(255,255,255,0.3)">Polygon · Tamper-proof · Legally binding</text>
    {/* verification dots */}
    {[330, 344, 358].map((x, i) => (
      <circle key={i} cx={x} cy={391} r="3" fill="rgba(45,212,191,0.4)">
        <animate attributeName="opacity" values="0.4;1;0.4" dur="1.5s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
      </circle>
    ))}

    {/* ── RECENT ACTIVITY CHIP ──────────────────── */}
    <rect x="40" y="424" width="340" height="26" rx="8" fill="rgba(255,255,255,0.03)" />
    <circle cx="54" cy="437" r="4" fill="#4ADE80">
      <animate attributeName="r" values="4;5;4" dur="2s" repeatCount="indefinite" />
    </circle>
    <text x="64" y="441" fontSize="9" fill="rgba(255,255,255,0.35)">New offer received · 3 bed, Victoria, Lagos · 2m ago</text>
  </svg>
);

/* ─────────────────────────────────────────────
   Hero Section
───────────────────────────────────────────── */
export const HeroSection: React.FC = () => (
  <section className="hero -mt-16 sm:-mt-20" aria-label="Hero Section">
    {/* Decorative backgrounds */}
    <div className="hero-grid" aria-hidden="true" />
    <div className="hero-glow" aria-hidden="true" />

    <div className="w">
      <div className="hero-layout">

        {/* ── LEFT: Badge → H1 → Sub → CTAs ── */}
        <div className="hero-left">
          <div className="hbadge r1">
            <span className="hbadge-dot" aria-hidden="true" />
            AI-powered &middot; 🇬🇧 🇳🇬 🇬🇭 🇰🇪 🇿🇦 🇦🇪 6 global markets
          </div>

          <h1 className="hero-h1 r2">
            Property<br />
            management<br />
            <em>built for everyone</em><br />
            in it.
          </h1>

          <p className="hero-sub r3">
            One platform for agents, landlords, tenants, and contractors.&nbsp;
            From listing to lease to maintenance &mdash; with AI at every step.
          </p>

          <div className="hero-btns r4">
            <Link href="/register" className="btn-hp">
              Get started <ArrowRight size={18} strokeWidth={2.5} />
            </Link>
            <Link href="/rent" className="btn-hg">
              <Search size={18} strokeWidth={2.5} /> Browse properties
            </Link>
          </div>
        </div>

        {/* ── RIGHT: Trust + Stats + Illustration ── */}
        <div className="hero-right r4">
          {/* Illustration */}
          <HeroIllustration />

          {/* Trust badges */}
          <div className="trust">
            <div className="ti">
              <Check size={14} strokeWidth={2.5} /> No credit card needed
            </div>
            <div className="ti">
              <Shield size={14} strokeWidth={2.5} /> UK GDPR compliant
            </div>
            <div className="ti">
              <Star size={14} strokeWidth={2.5} /> 4.9 &middot; 2,400+ reviews
            </div>
          </div>

          {/* Stats */}
          <div className="hstats hero-stats-right">
            <div className="hs">
              <div className="hs-v">48<s>k</s></div>
              <div className="hs-l">Properties managed</div>
            </div>
            <div className="hs">
              <div className="hs-v">12<s>k</s></div>
              <div className="hs-l">Active users</div>
            </div>
            <div className="hs">
              <div className="hs-v">6</div>
              <div className="hs-l">Global markets 🇬🇧🇳🇬🇬🇭🇰🇪🇿🇦🇦🇪</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  </section>
);
