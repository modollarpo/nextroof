import { Repository, FindManyOptions, FindOneOptions } from 'typeorm';

export function agencyScopedQuery<T>(
  repo: Repository<T>,
  agencyId: string,
  options: FindManyOptions<T> | FindOneOptions<T>,
): FindManyOptions<T> | FindOneOptions<T> {
  const existing = options.where as Record<string, any> | undefined;
  if (existing && !('agencyId' in existing)) {
    return { ...options, where: { ...existing, agencyId } } as any;
  }
  return options;
}