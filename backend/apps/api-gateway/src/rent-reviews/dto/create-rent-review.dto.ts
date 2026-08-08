import { IsString, IsEnum, IsOptional, IsNumber, IsDateString, IsUUID, Min } from 'class-validator';

export class CreateRentReviewDto {
  @IsUUID() tenancyId: string;
  @IsOptional() @IsUUID() landlordId?: string;
  @IsOptional() @IsUUID() tenantId?: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsOptional() @IsUUID() agencyId?: string;

  @IsEnum(['periodic', 'market', 'tenant_initiated', 'landlord_initiated'])
  reviewType: 'periodic' | 'market' | 'tenant_initiated' | 'landlord_initiated';

  @IsOptional() @IsNumber() @Min(0) currentRent?: number;

  @IsOptional() @IsNumber() @Min(0) proposedRent?: number;

  @IsOptional() @IsDateString() effectiveDate?: string;

  @IsOptional() @IsString() regionCode?: string;

  @IsOptional() @IsString() notes?: string;

  @IsOptional() @IsString() currency?: string;
}
