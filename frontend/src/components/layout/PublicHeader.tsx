'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/stores/auth.store';
const NAV_LINKS = [
  { label: 'Buy',         href: '/buy' },
  { label: 'Rent',        href: '/rent' },
  { label: 'Sell',        href: '/sell' },
  { label: 'House Prices', href: '/house-prices' },
  { label: 'New Homes',   href: '/new-homes' },
  { label: 'Map',         href: '/map-search' },
  { label: 'Agents',      href: '/agents' },
  { label: 'Commercial',  href: '/search?type=commercial' },
];

export function PublicHeader() {
  const pathname = usePathname();
  const user = useAuthStore(s => s.user);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className="fixed top-0 left-0 right-0 z-[1000] transition-all duration-300 h-16 sm:h-20 flex items-center"
        style={{
          transform: 'translateY(0)',
          backgroundColor: scrolled ? 'rgba(11, 31, 51, 0.98)' : 'rgba(11, 31, 51, 0.94)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          borderBottom: scrolled ? '1px solid rgba(255, 255, 255, 0.08)' : '1px solid rgba(255, 255, 255, 0.07)',
          boxShadow: scrolled ? '0 4px 20px rgba(0, 0, 0, 0.2)' : 'none',
        }}
        role="banner"
      >
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          
          {/* Logo */}
          <Link href="/" className="flex items-center flex-shrink-0" onClick={() => setMobileMenuOpen(false)}>
            <img
              src="/logo-white.svg"
              alt="NextRoof Logo"
              className="h-8 sm:h-9 w-auto"
            />
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2">
            {NAV_LINKS.map(({ label, href }) => {
              const active = pathname === href || pathname.startsWith(href.split('?')[0] + '/');
              return (
                <Link
                  key={href}
                  href={href}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                    active
                      ? 'bg-teal-500/15 text-teal-400'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Desktop Right Actions */}
          <div className="hidden sm:flex items-center gap-3">
            {user ? (
              <Link
                href="/dashboard"
                className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-teal-500/25 flex items-center gap-1.5"
              >
                Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="px-4 py-2 rounded-xl text-sm font-semibold transition-all text-white/80 hover:text-white hover:bg-white/10"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-sm transition-all shadow-lg shadow-teal-500/25"
                >
                  Register
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Hamburger Toggle Button */}
          <button
            onClick={() => setMobileMenuOpen(o => !o)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            className="lg:hidden p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

        </div>
      </header>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 top-16 sm:top-20 z-[999] bg-[#0B1F33]/98 backdrop-blur-xl flex flex-col justify-between p-6 lg:hidden animate-fade-in"
          style={{ height: 'calc(100dvh - 4rem)' }}
        >
          <div className="space-y-2 overflow-y-auto py-2">
            <p className="text-xs font-bold text-teal-400 uppercase tracking-widest px-3 mb-2">Navigation</p>
            {NAV_LINKS.map(({ label, href }) => {
              const active = pathname === href || pathname.startsWith(href.split('?')[0] + '/');
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-4 py-3 rounded-2xl text-base font-semibold transition-all ${
                    active
                      ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {label}
                  <ArrowRight className="w-4 h-4 opacity-50" />
                </Link>
              );
            })}
          </div>

          {/* Mobile Drawer Footer Actions */}
          <div className="pt-4 border-t border-white/10 space-y-3">
            {user ? (
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-bold text-base shadow-lg shadow-teal-500/25"
              >
                Go to Dashboard <ArrowRight className="w-5 h-5" />
              </Link>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center py-3.5 rounded-2xl border border-white/20 text-white font-semibold text-base hover:bg-white/10 transition-all"
                >
                  Sign In
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center justify-center py-3.5 rounded-2xl bg-teal-500 text-slate-950 font-bold text-base shadow-lg shadow-teal-500/25"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

