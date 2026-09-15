'use client';

import React from 'react';
import { ArrowRight, Search, Check, Shield, Star } from 'lucide-react';
import Link from 'next/link';
import { HeroSearchCard } from '@/components/home/HeroSearchCard';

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

        {/* ── RIGHT: Search + Trust + Stats ── */}
        <div className="hero-right r4">
          <HeroSearchCard />

          {/* Trust badges */}
          <div className="trust">
            <div className="ti">
              <Check size={14} strokeWidth={2.5} /> No credit card needed
            </div>
            <div className="ti">
              <Shield size={14} strokeWidth={2.5} /> UK GDPR compliant
            </div>
            <div className="ti">
              <Star size={14} strokeWidth={2.5} /> 30+ dashboards built
            </div>
          </div>

          {/* Stats */}
          <div className="hstats hero-stats-right">
            <div className="hs">
              <div className="hs-v">30<s>+</s></div>
              <div className="hs-l">Dashboards &amp; workflows</div>
            </div>
            <div className="hs">
              <div className="hs-v">90<s>+</s></div>
              <div className="hs-l">Lender products integrated</div>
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
