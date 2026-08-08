import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min, Max } from 'class-validator';

export class PaginatedQueryDto {
  @IsInt()
  @IsOptional()
  @Min(1)
  page?: number = 1;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  get skip(): number { return ((this.page ?? 1) - 1) * (this.limit ?? 20); }
  get take(): number { return this.limit ?? 20; }
}

export class PaginatedMetaDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function paginateMeta<T>(total: number, page: number, limit: number): { data: T[]; meta: PaginatedMetaDto } {
  return {
    data: [] as unknown as T[],
    meta: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / Math.max(limit, 1)),
    },
  };
}