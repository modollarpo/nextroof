'use client';

import React from 'react';
import { SubscriptionBanner } from '@/components/SubscriptionBanner';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[rgb(var(--surface-subtle))]">
      <SubscriptionBanner />
      {children}
    </div>
  );
}
