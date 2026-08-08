import Link from 'next/link';
import Image from 'next/image';
import { RegisterForm } from '@/components/auth/RegisterForm';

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
          <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
          <p className="text-slate-500 mt-1 text-sm">Join NextRoof Today</p>
        </div>

        <RegisterForm />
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
