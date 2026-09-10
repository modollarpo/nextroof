import { Repository, FindManyOptions, FindOneOptions } from 'typeorm';

export function agencyScopedQuery<T>(
  repo: Repository<T>,
  agencyId: string,
  options: FindManyOptions<T> | FindOneOptions<T>,
): FindManyOptions<T> | FindOneOptions<T> {
  // super_admin / unscoped callers: leave the query untouched.
  if (!agencyId) return options;
  const existing = options.where as Record<string, any> | undefined;
  if (existing && typeof existing === 'object' && !('agencyId' in existing)) {
    return { ...options, where: { ...existing, agencyId } } as any;
  }
  if (!existing) {
    // No where clause was supplied — scope the whole query to the agency so
    // callers (e.g. team listing) never return cross-agency rows.
    return { ...options, where: { agencyId } } as any;
  }
  return options;
}