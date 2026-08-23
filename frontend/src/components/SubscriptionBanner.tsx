'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

interface PlanInfo {
  status: 'none' | 'trialing' | 'active' | 'past_due' | 'paused' | 'cancelled';
  planName: string;
  trialDaysRemaining: number | null;
}

/**
 * Persistent banner that surfaces plan/trial state and any just-hit
 * upgrade prompt (set by the API client when a 402 is returned).
 */
export function SubscriptionBanner() {
  const [plan, setPlan] = useState<PlanInfo | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setReason(sessionStorage.getItem('nr:upgrade_reason'));
    }
    let active = true;
    api
      .get('/billing/my-plan')
      .then((r) => active && setPlan(r.data as PlanInfo))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const msgs: { text: string; warn: boolean }[] = [];

  if (reason) {
    msgs.push({ text: `${reason} Upgrade your plan to continue.`, warn: true });
  }

  if (plan) {
    const { status, planName, trialDaysRemaining } = plan;
    if (status === 'trialing' && trialDaysRemaining !== null && trialDaysRemaining > 0) {
      msgs.push({
        text: `You're on a ${planName} free trial — ${trialDaysRemaining} day(s) remaining. Upgrade anytime.`,
        warn: false,
      });
    } else if (status === 'trialing') {
      msgs.push({ text: `Your ${planName} trial has ended. Upgrade to keep using all features.`, warn: true });
    } else if (status === 'past_due') {
      msgs.push({ text: `Your ${planName} payment is past due. Update billing to avoid interruption.`, warn: true });
    } else if (status === 'cancelled') {
      msgs.push({ text: `Your ${planName} subscription was cancelled. Upgrade to restore access.`, warn: true });
    }
  }

  if (msgs.length === 0) return null;

  return (
    <div className="border-b">
      {msgs.map((m, i) => (
        <div
          key={i}
          className={`px-4 py-2 text-sm flex items-center gap-2 ${
            m.warn ? 'bg-amber-50 text-amber-900 border-amber-300' : 'bg-sky-50 text-sky-900 border-sky-300'
          }`}
        >
          <span>{m.text}</span>
          <Link
            href="/pricing?upgrade=1"
            className="font-semibold underline whitespace-nowrap"
            onClick={() => {
              if (typeof window !== 'undefined') sessionStorage.removeItem('nr:upgrade_reason');
            }}
          >
            View plans
          </Link>
        </div>
      ))}
    </div>
  );
}
