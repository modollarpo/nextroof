import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Create Account — NextRoof',
  description: 'Create your free NextRoof account for estate and letting agents, landlords and tenants. AI-powered property management in minutes.',
  robots: { index: false, follow: false },
};

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-teal-50 flex flex-col items-center p-4">
      <div className="w-full max-w-md flex-1 flex flex-col justify-center mt-8">
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-4">
            <Link href="/">
              <Image src="/logo.svg" alt="NextRoof" width={221} height={48} className="h-12 w-auto hover:opacity-90 transition-opacity" />
            </Link>
          </div>
          <h1 className="text-2xl font-bold text-txt">Create your account</h1>
          <p className="text-txt-muted mt-1 text-sm">Join NextRoof Today</p>
        </div>

        <RegisterForm />
      </div>

      {/* Footer */}
      <div className="mt-auto pt-8 pb-4">
        <p className="text-center text-xs text-txt-faint">
          © {new Date().getFullYear()} NextRoof Ltd · <Link href="/privacy" className="hover:text-txt-muted transition-colors">Privacy</Link> · <Link href="/terms" className="hover:text-txt-muted transition-colors">Terms</Link>
        </p>
      </div>
    </div>
  );
}
