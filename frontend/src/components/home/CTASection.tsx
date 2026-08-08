'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export const CTASection: React.FC = () => {
  return (
    <section className="cta-sec">
      <div className="cta-gbg" aria-hidden="true" />
      <div className="w ctac">
        <h2 className="ctah rv">Ready to upgrade your<br />property experience?</h2>
        <p className="ctasub rv d1">
          Join thousands of agents, landlords, and tenants using nextroof across the UK and Africa.
        </p>
        <div className="ctabtns rv d2">
          <Link href="/register" className="btn-cp">
            Start for free <ArrowRight size={16} strokeWidth={2.5} />
          </Link>
          <Link href="/pricing" className="btn-cs">
            View pricing
          </Link>
        </div>
        <p className="rv d3 mt-[18px] text-[12px] text-white/25">
          No credit card &middot; Free up to 5 properties &middot; Cancel anytime
        </p>
      </div>
    </section>
  );
};
