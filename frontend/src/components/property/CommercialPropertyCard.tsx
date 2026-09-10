'use client';

import Link from 'next/link';
import { Building2, MapPin, Ruler, Car, Zap, Tag } from 'lucide-react';
import { formatCurrency } from '@/lib/currency';

export default function CommercialPropertyCard({ property: c }: { property: any }) {
  const address = c.addressLine1 ?? 'Commercial property';
  const city = c.city ?? '';
  const postcode = c.postcode ?? '';
  const type = c.propertyType ?? c.base_type ?? 'Commercial';
  const href = c.propertyId ? `/properties/${c.propertyId}` : '#';

  return (
    <Link
      href={href}
      className="group block bg-white rounded-2xl border border-border overflow-hidden hover:shadow-lg hover:border-teal-200 transition-all duration-200"
    >
      <div
        className="relative h-32 flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg, #0B1F33, #0E7490)' }}
      >
        <Building2 className="w-10 h-10 text-white/80" />
        <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 text-white text-[10px] font-semibold uppercase tracking-wide">
          Commercial
        </span>
        {type && (
          <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-teal-500/90 text-white text-[10px] font-semibold capitalize">
            {type}
          </span>
        )}
      </div>

      <div className="p-4">
        <p className="text-sm font-semibold text-txt truncate">{address}</p>
        <p className="text-xs text-txt-muted flex items-center gap-1 truncate mb-3">
          <MapPin className="w-3 h-3 shrink-0" />
          {[city, postcode].filter(Boolean).join(', ') || 'Location available on enquiry'}
        </p>

        <div className="grid grid-cols-2 gap-2 text-xs">
          {c.floorArea != null && (
            <div className="flex items-center gap-1.5 text-txt-muted">
              <Ruler className="w-3.5 h-3.5 text-txt-faint" />
              <span>{Number(c.floorArea).toLocaleString()} sqft</span>
            </div>
          )}
          {c.parkingSpaces != null && (
            <div className="flex items-center gap-1.5 text-txt-muted">
              <Car className="w-3.5 h-3.5 text-txt-faint" />
              <span>{c.parkingSpaces} spaces</span>
            </div>
          )}
          {c.useClass && (
            <div className="flex items-center gap-1.5 text-txt-muted">
              <Tag className="w-3.5 h-3.5 text-txt-faint" />
              <span className="capitalize truncate">{c.useClass}</span>
            </div>
          )}
          {c.epcRating && (
            <div className="flex items-center gap-1.5 text-txt-muted">
              <Zap className="w-3.5 h-3.5 text-txt-faint" />
              <span>EPC {c.epcRating}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between mt-3 pt-3 border-t border-surface-muted">
          <div>
            <p className="text-base font-bold text-txt tabular-nums">
              {c.price ? formatCurrency(Number(c.price), 'GBP') : 'POA'}
            </p>
            {c.serviceCharge != null && Number(c.serviceCharge) > 0 && (
              <p className="text-[10px] text-txt-faint">
                SC {formatCurrency(Number(c.serviceCharge), 'GBP')}/yr
              </p>
            )}
          </div>
          <span className="text-xs font-semibold text-teal-600 group-hover:underline">
            View details
          </span>
        </div>
      </div>
    </Link>
  );
}
