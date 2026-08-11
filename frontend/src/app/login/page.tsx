import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { CheckCircle } from 'lucide-react';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Login — NextRoof Property Management',
  description: 'Log in to your NextRoof account to manage properties, tenancies, rent collection and listings from a single dashboard.',
  robots: { index: false, follow: false },
};

const TRUST_SIGNALS = [
  'SOC 2 Type II certified',
  '6-region compliance engine',
  'Enterprise-grade security',
];

export default function LoginPage() {
  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col lg:flex-row">
      {/* Left panel — brand (desktop only) */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[40%] flex-col justify-between p-10 xl:p-14 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, rgb(var(--nr-navy)) 0%, rgb(17 54 88) 50%, rgb(var(--nr-teal)) 100%)' }}>
        
        {/* Background pattern */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }} />
        
        {/* Floating cards decoration */}
        <div className="absolute top-24 right-8 w-48 h-28 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm rotate-3 shadow-2xl" />
        <div className="absolute top-40 right-20 w-40 h-24 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm -rotate-2 shadow-xl" />
        <div className="absolute bottom-32 left-8 w-44 h-26 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm rotate-1 shadow-xl" />

        <div className="relative z-10">
          <Link href="/">
            <Image src="/logo-white.svg" alt="NextRoof" width={184} height={40} className="h-10 w-auto" />
          </Link>
        </div>

        <div className="relative z-10 space-y-8">
          <div>
            <h2 className="text-3xl xl:text-4xl font-bold text-white leading-tight text-balance">
              Property management,<br />reimagined for enterprise.
            </h2>
            <p className="text-white/60 mt-3 text-base leading-relaxed max-w-sm">
              AI-powered platform for property agencies, landlords, and tenants across 6 global markets.
            </p>
          </div>

          <div className="space-y-3">
            {TRUST_SIGNALS.map(sig => (
              <div key={sig} className="flex items-center gap-3">
                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: 'rgb(var(--nr-teal-light) / 0.2)', border: '1px solid rgb(var(--nr-teal-light) / 0.3)' }}>
                  <CheckCircle className="w-3 h-3 text-teal-400" />
                </div>
                <span className="text-sm text-white/70 font-medium">{sig}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-4 pt-4 border-t border-white/10">
          <div className="flex -space-x-2">
            {['AS', 'KO', 'MJ', 'FB'].map((init, i) => (
              <div key={i} className="w-8 h-8 rounded-full border-2 border-white/20 flex items-center justify-center text-[10px] font-bold text-white/80"
                style={{ background: `hsl(${200 + i * 25}, 60%, 35%)` }}>
                {init}
              </div>
            ))}
          </div>
          <p className="text-xs text-white/50">Trusted by <strong className="text-white/75">2,400+</strong> property professionals</p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen min-h-[100dvh] p-4 sm:p-8 lg:p-12">
        
        {/* Mobile logo */}
        <div className="lg:hidden mb-8">
          <Link href="/">
            <Image src="/logo.svg" alt="NextRoof" width={184} height={40} className="h-10 w-auto" />
          </Link>
        </div>

        {/* Client LoginForm component */}
        <LoginForm />

        {/* Footer */}
        <div className="mt-auto pt-8">
          <p className="text-center text-xs text-slate-400">
            © {new Date().getFullYear()} NextRoof Ltd · <Link href="/privacy" className="hover:text-slate-600 transition-colors">Privacy</Link> · <Link href="/terms" className="hover:text-slate-600 transition-colors">Terms</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
