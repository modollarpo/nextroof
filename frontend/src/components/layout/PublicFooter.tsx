'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Twitter, Instagram, Linkedin, Apple, PlayCircle, Settings, ChevronDown } from 'lucide-react';
import { MarketChips } from '@/components/home/GlobalReach';
import { useCookieConsent } from '@/components/consent/CookieConsentContext';

const FOOTER_LINKS = [
  {
    title: 'Properties',
    links: [
      { label: 'Rent', href: '/rent' },
      { label: 'Buy', href: '/buy' },
      { label: 'Sell', href: '/sell' },
      { label: 'House Prices', href: '/house-prices' },
      { label: 'Map Search', href: '/map-search' },
      { label: 'Compare', href: '/compare' },
      { label: 'New Homes', href: '/new-homes' },
      { label: 'Agents', href: '/agents' },
    ]
  },
  {
    title: 'Platform',
    links: [
      { label: 'Features', href: '/features' },
      { label: 'Integrations', href: '/integrations' },
      { label: 'Kiki AI', href: '/#ai' },
      { label: 'Payments', href: '/pricing' },
      { label: 'Document Engine', href: '/#features' },
      { label: 'Mobile Apps', href: '/#app' },
    ]
  },
  {
    title: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Blog', href: '/blog' },
      { label: 'Careers', href: '/careers' },
      { label: 'Press', href: '/press' },
      { label: 'Partners', href: '/partners' },
    ]
  },
  {
    title: 'Legal',
    links: [
      { label: 'Terms of Service', href: '/terms' },
      { label: 'Privacy Policy', href: '/privacy' },
      { label: 'Cookie Policy', href: '/cookies' },
      { label: 'Security', href: '/security' },
    ]
  }
];

export function PublicFooter() {
  const { resetConsent } = useCookieConsent();
  const [openCol, setOpenCol] = React.useState<number | null>(null);
  return (
    <footer id="footer">
      {/* 1. Market Strip */}
      <MarketChips />

      {/* 2. Main Footer Content */}
      <div className="ftmain">
        <div className="w">
          <div className="ftg">
            {/* Brand Column */}
            <div className="ftbrand">
              <Link href="/" style={{ display: 'block', marginBottom: '20px' }}>
                <Image src="/logo-white.svg" alt="NextRoof Logo" width={166} height={36} style={{ height: '36px', width: 'auto' }} />
              </Link>
              <p className="ftbdesc">
                Enterprise property management powered by Kiki AI. Scaling success across 6 global markets.
              </p>
              
              {/* Social Links */}
              <div className="ftsoc">
                <a className="fts" aria-label="Facebook" href="https://www.facebook.com/nextroof" target="_blank" rel="noopener noreferrer"><Facebook size={16} /></a>
                <a className="fts" aria-label="Twitter / X" href="https://twitter.com/nextroof" target="_blank" rel="noopener noreferrer"><Twitter size={16} /></a>
                <a className="fts" aria-label="Instagram" href="https://www.instagram.com/nextroof" target="_blank" rel="noopener noreferrer"><Instagram size={16} /></a>
                <a className="fts" aria-label="LinkedIn" href="https://www.linkedin.com/company/nextroof" target="_blank" rel="noopener noreferrer"><Linkedin size={16} /></a>
              </div>

              {/* App Links */}
              <div className="ftaplbl">Mobile ecosystem</div>
              <div className="ftabs">
                <a className="ftab" href="https://nextroof.co.uk" target="_blank" rel="noopener noreferrer" title="NextRoof Web App">
                  <Apple size={20} />
                  <div>
                    <div className="ftab-top">Download on</div>
                    <div className="ftab-main">App Store</div>
                  </div>
                </a>
                <a className="ftab" href="https://play.google.com/store/search?q=nextroof" target="_blank" rel="noopener noreferrer" title="NextRoof on Google Play">
                  <PlayCircle size={20} />
                  <div>
                    <div className="ftab-top">Get it on</div>
                    <div className="ftab-main">Google Play</div>
                  </div>
                </a>
              </div>
            </div>

            {/* Links Columns */}
            {FOOTER_LINKS.map((col, idx) => {
              const isOpen = openCol === idx;
              return (
                <div key={col.title}>
                  <button
                    type="button"
                    onClick={() => setOpenCol(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="ft-acc-head"
                  >
                    <h4 className="fth">{col.title}</h4>
                    <ChevronDown className="ft-acc-chev" size={16} />
                  </button>
                  <div className={`ft-acc-panel ${isOpen ? 'ft-acc-open' : ''}`}>
                    <div className="ftlinks">
                      {col.links.map((link) => (
                        <Link key={link.label} href={link.href}>
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. Bottom Bar */}
      <div className="ftbot">
        <div className="w">
          <div className="ftboti">
            <div className="ftcopy">
              &copy; {new Date().getFullYear()} NextRoof Ltd. is a product of Storegrill Inc Ltd, Registered in England &amp; Wales.
            </div>
            <div className="ftbotlinks">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <Link href="/cookies">Cookies</Link>
              <Link href="/cookies/preferences" className="flex items-center gap-1">
                <Settings className="w-3 h-3" />
                Cookie Settings
              </Link>
              <Link href="/security">Security</Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
