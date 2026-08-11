import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft } from 'lucide-react';
import { ForgotPasswordForm } from '@/components/auth/ForgotPasswordForm';

export const metadata: Metadata = {
  title: 'Reset Your Password — NextRoof',
  description: 'Reset your NextRoof account password securely. Enter your email and we will send you a password reset link.',
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col items-center p-4 bg-[rgb(var(--surface-subtle))]">
      <div className="w-full max-w-[400px] flex-1 flex flex-col justify-center mt-8">
        {/* Logo */}
        <div className="flex justify-center mb-8">
          <Link href="/">
            <Image src="/logo.svg" alt="NextRoof" width={221} height={48} className="h-12 w-auto hover:opacity-90 transition-opacity" />
          </Link>
        </div>

        <ForgotPasswordForm />

        <div className="flex justify-center mt-6">
          <Link href="/login" className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Back to sign in
          </Link>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-auto pt-8 pb-4">
        <p className="text-center text-xs text-slate-400">
          © {new Date().getFullYear()} NextRoof Ltd · <Link href="/privacy" className="hover:text-slate-600 transition-colors">Privacy</Link> · <Link href="/terms" className="hover:text-slate-600 transition-colors">Terms</Link>
        </p>
      </div>
    </div>
  );
}
