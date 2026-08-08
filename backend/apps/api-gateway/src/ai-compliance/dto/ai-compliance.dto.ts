import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, IsArray, IsDateString, Min } from 'class-validator';

export class RunPropertyCheckDto {
  @IsString() agencyId: string;
  @IsEnum(['gas_safety', 'epc', 'electrical', 'fire_safety', 'hmo', 'deposit', 'right_to_rent', 'comprehensive']) checkType: string;
  @IsOptional() @IsString() modelVersion?: string;
}

export class GenerateCertificateDto {
  @IsString() agencyId: string;
  @IsString() propertyId: string;
  @IsEnum(['annual', 'periodic', 'letting', 'sale']) certificateType: string;
  @IsDateString() validFrom: string;
  @IsDateString() validUntil: string;
  @IsNumber() @Min(0) overallScore: number;
  @IsNumber() @Min(0) checksPassed: number;
  @IsNumber() @Min(0) checksTotal: number;
  @IsOptional() @IsString() documentUrl?: string;
}

export class CreateRenewalScheduleDto {
  @IsString() agencyId: string;
  @IsString() propertyId: string;
  @IsString() documentType: string;
  @IsDateString() currentExpiryDate: string;
  @IsNumber() @Min(0) renewalLeadTimeDays: number;
  @IsBoolean() autoRenew: boolean;
}

export class BulkCheckDto {
  @IsString() agencyId: string;
  @IsArray() propertyIds: string[];
  @IsEnum(['gas_safety', 'epc', 'electrical', 'fire_safety', 'comprehensive']) checkType: string;
}
