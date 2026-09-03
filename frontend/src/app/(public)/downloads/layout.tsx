import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Free Resources | NextRoof',
  description: 'Download free property management checklists, guides, and reports from the NextRoof team.',
};

export default function DownloadsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
