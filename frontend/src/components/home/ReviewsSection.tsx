'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Users, Home, Wrench } from 'lucide-react';

const PILOT_ROLES = [
  {
    icon: Users,
    title: 'Founding Agent',
    description: 'Pilot the full platform: CRM pipeline, Kiki AI lead scoring, one-click tenancy documents, compliance engine.',
    grad: 'linear-gradient(135deg, #0B1F33, #0E7490)',
  },
  {
    icon: Home,
    title: 'Founding Landlord',
    description: 'Portfolio dashboard, arrears prediction 30 days early, Open Banking rent collection.',
    grad: 'linear-gradient(135deg, #7C3AED, #8B5CF6)',
  },
  {
    icon: Wrench,
    title: 'Founding Contractor',
    description: 'Matched maintenance jobs, e-signed invoices, fast digital payment.',
    grad: 'linear-gradient(135deg, #059669, #10B981)',
  },
];

export const ReviewsSection: React.FC = () => {
  return (
    <section className="sec">
      <div className="w">
        <div className="rv">
          <div className="lbl">Founding Pilot Programme</div>
          <h2 className="h2">Join the founding pilot cohort.</h2>
          <p className="sub mt-3">
            A limited number of UK agencies, landlords and contractors get founding
            terms &mdash; locked for life &mdash; in exchange for structured feedback.
          </p>
        </div>
        
        <div className="g3 mt-10">
          {PILOT_ROLES.map((role, i) => (
            <div key={i} className={`rvcard rv ${i > 0 ? `d${i}` : ''}`}>
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4"
                style={{ background: role.grad }}>
                <role.icon size={24} className="text-white" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">{role.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{role.description}</p>
            </div>
          ))}
        </div>

        <div className="text-center mt-10 rv d3">
          <Link href="/register" className="btn-hp inline-flex items-center gap-2">
            Apply for the pilot <ArrowRight size={18} strokeWidth={2.5} />
          </Link>
          <p className="text-xs text-slate-500 mt-3">No card required</p>
        </div>
      </div>
    </section>
  );
};
