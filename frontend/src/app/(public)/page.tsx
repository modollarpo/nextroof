'use client';

import React, { useEffect } from 'react';
import { HeroSection } from '@/components/home/HeroSection';
import { InstantValuationStrip } from '@/components/home/InstantValuationStrip';
import { TickerSection } from '@/components/home/TickerSection';
import { RoleShowcase } from '@/components/home/RoleShowcase';
import { StatsBar } from '@/components/home/StatsBar';
import { KikiAISection } from '@/components/home/KikiAISection';
import { PlatformCapabilities } from '@/components/home/PlatformCapabilities';
import { ReviewsSection } from '@/components/home/ReviewsSection';
import { GlobalReach } from '@/components/home/GlobalReach';
import { AppPromotion } from '@/components/home/AppPromotion';
import { CTASection } from '@/components/home/CTASection';
import {
  OrganizationStructuredData,
  LocalBusinessStructuredData,
  ServiceStructuredData,
  FAQStructuredData,
} from '@/components/seo/StructuredData';

import { useSeo } from '@/lib/use-seo';

export default function LandingPage() {
  useSeo({
    title: 'NextRoof — AI-Powered Property Management',
    description: 'Search 222,000+ verified properties for sale and rent, manage tenancies and collect rent with AI. Property management for agents, landlords and tenants across 6 markets.',
    path: '/',
    type: 'website',
    focusKeyphrase: 'AI property management platform',
    keywords: ['property management platform', 'property management software', 'buy property', 'rent property', 'estate agent software', 'lettings platform', 'AI property search', 'landlord tenant portal', 'rent collection', 'property valuation'],
  });

  useEffect(() => {
    const observerOptions = {
      threshold: 0.1,
      rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('on');
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    const revealElements = document.querySelectorAll('.rv');
    revealElements.forEach(el => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div className="landing-body">
      <OrganizationStructuredData />
      <LocalBusinessStructuredData />
      <ServiceStructuredData name="Property Buying Service" description="Browse and buy residential and commercial properties across 6 global markets with AI-powered search." serviceType="Property Sales" />
      <ServiceStructuredData name="Property Rental Service" description="Find rental properties with verified listings, blockchain contracts, and digital tenancy agreements." serviceType="Property Rentals" />
      <ServiceStructuredData name="Property Valuation" description="AI-powered property valuations and market analysis for accurate pricing decisions." serviceType="Property Valuation" />
      <ServiceStructuredData name="Tenant Management" description="Complete tenant lifecycle management from screening to rent collection and maintenance." serviceType="Tenant Management" />
      <FAQStructuredData questions={[
        { question: 'What is NextRoof?', answer: 'NextRoof is an AI-powered property management platform that serves agents, landlords, tenants, and contractors across 6 global markets including the UK, Nigeria, Ghana, Kenya, South Africa, and the UAE.' },
        { question: 'How much does NextRoof cost?', answer: 'NextRoof offers transparent pricing from free for basic usage to enterprise plans starting at £49/month. Every plan includes access to Kiki AI, document management, and payment processing.' },
        { question: 'Is NextRoof available in my country?', answer: 'NextRoof operates in the UK, Nigeria, Ghana, Kenya, South Africa, and the UAE, with local compliance, pricing, and payment integrations for each market.' },
        { question: 'What is Kiki AI?', answer: 'Kiki AI is NextRoof\'s built-in artificial intelligence assistant that helps with property valuations, lead scoring, rent reviews, maintenance triage, and natural language property search.' },
      ]} />
      <main>
        {/* 1. Hero */}
        <HeroSection />
        <InstantValuationStrip />

        {/* 2. Ticker */}
        <TickerSection />

        {/* 3. Role Showcase */}
        <RoleShowcase />

        {/* 4. Stats Bar */}
        <StatsBar />

        {/* 5. Kiki AI */}
        <KikiAISection />

        {/* 6. Platform Capabilities (Added missing section) */}
        <PlatformCapabilities />

        {/* 7. Reviews */}
        <ReviewsSection />

        {/* 8. Global Reach */}
        <GlobalReach />

        {/* 9. App Promotion */}
        <AppPromotion />

        {/* 10. Final CTA */}
        <CTASection />
      </main>
    </div>
  );
}
