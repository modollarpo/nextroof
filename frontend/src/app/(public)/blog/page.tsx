import type { Metadata } from 'next';
export const metadata: Metadata = {
  title: 'Blog — Property Insights & PropTech',
  description: 'Expert articles on property management, AI in real estate, UK rental market trends, landlord guides and estate agent productivity tips from the nextroof team.',
  keywords: ['property management blog', 'proptech news', 'UK rental market', 'landlord guide', 'estate agent tips'],
};

export default function BlogPage() {
  const posts = [
    { title: 'How AI is transforming rent arrears management in 2025', category: 'AI & PropTech', date: '14 Feb 2025', read: '5 min read', excerpt: 'Machine learning models are now predicting arrears 30 days before they occur — giving landlords and agents time to intervene.' },
    { title: 'The complete guide to UK Section 21 reform', category: 'Legislation', date: '8 Feb 2025', read: '8 min read', excerpt: 'Everything landlords and agents need to know about the Renters Reform Bill and what it means for tenancy management.' },
    { title: 'Open banking for property: a practical guide', category: 'Finance', date: '1 Feb 2025', read: '6 min read', excerpt: 'How real-time bank data is replacing paper payslips for tenant affordability checks — and why it\'s better for everyone.' },
    { title: 'nextroof expands to Nigeria and Ghana', category: 'Company News', date: '20 Jan 2025', read: '3 min read', excerpt: 'We\'re bringing the full nextroof platform to Lagos and Accra, with local payment rails, currency support, and regulatory compliance.' },
    { title: 'Maintenance that books itself: the Kiki AI approach', category: 'AI & PropTech', date: '12 Jan 2025', read: '4 min read', excerpt: 'How our AI triages maintenance requests, categorises them, and assigns the optimal contractor — without human intervention.' },
    { title: 'EPC upgrades: what landlords need to do before 2028', category: 'Compliance', date: '5 Jan 2025', read: '7 min read', excerpt: 'The proposed minimum EPC C requirement is coming. Here\'s a property-by-property guide to what\'s required and what it costs.' },
  ];
  const categories = ['All', 'AI & PropTech', 'Legislation', 'Finance', 'Compliance', 'Company News'];
  return (
    <main className="max-w-5xl mx-auto px-4 py-20">
      <div className="mb-12">
        <h1 className="text-4xl font-extrabold text-slate-900 mb-4">Property Intelligence</h1>
        <p className="text-lg text-slate-600">Insights from the nextroof team on property, technology and markets.</p>
        <div className="flex gap-2 mt-6 flex-wrap">
          {categories.map(c => <button key={c} className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:border-teal-400 hover:text-teal-700 transition-colors first:bg-navy first:text-white first:border-navy">{c}</button>)}
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {posts.map(p => (
          <article key={p.title} className="bg-white rounded-2xl border border-slate-200 overflow-hidden hover:shadow-md hover:border-teal-200 transition-all cursor-pointer group">
            <div className="aspect-video bg-gradient-to-br from-slate-100 to-slate-200" />
            <div className="p-5">
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-semibold text-teal-600 bg-teal-50 px-2 py-0.5 rounded-full">{p.category}</span>
                <span className="text-xs text-slate-400">{p.read}</span>
              </div>
              <h2 className="font-bold text-slate-900 group-hover:text-teal-700 transition-colors leading-snug mb-2">{p.title}</h2>
              <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">{p.excerpt}</p>
              <p className="text-xs text-slate-400 mt-4">{p.date}</p>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
