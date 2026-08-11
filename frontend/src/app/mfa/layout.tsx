import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Two-Factor Authentication — NextRoof',
  description: 'Complete two-factor authentication to securely sign in to your NextRoof account.',
  robots: { index: false, follow: false },
};

export default function MFALayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
