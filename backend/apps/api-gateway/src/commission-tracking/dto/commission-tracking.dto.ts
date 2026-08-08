import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, IsArray, IsDateString, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateStructureDto {
  @IsString() agencyId: string;
  @IsString() name: string;
  @IsEnum(['percentage', 'tiered', 'flat', 'hybrid']) type: string;
  @IsEnum(['all_agents', 'specific_agents', 'property_type', 'region']) applicability: string;
  @IsOptional() tiers?: any;
  @IsOptional() @IsNumber() @Min(0) flatRate?: number;
  @IsOptional() @IsNumber() @Min(0) minAmount?: number;
  @IsOptional() @IsNumber() @Min(0) maxAmount?: number;
  @IsString() currency: string;
}

export class CalculateCommissionDto {
  @IsString() agencyId: string;
  @IsString() agentId: string;
  @IsString() structureId: string;
  @IsString() propertyId: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsString() transactionId: string;
  @IsEnum(['sale', 'letting', 'management', 'renewal']) type: string;
  @IsNumber() @Min(0) baseAmount: number;
}

export class ApproveCommissionDto {
  @IsString() approvedBy: string;
  @IsOptional() @IsString() notes?: string;
}

export class CreatePayoutDto {
  @IsString() agencyId: string;
  @IsString() agentId: string;
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
}

export class CreateSplitDto {
  @IsString() agencyId: string;
  @IsString() agentId: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsEnum(['percentage', 'fixed_amount']) splitType: string;
  @IsNumber() @Min(0) splitValue: number;
  @IsOptional() @IsString() leadSource?: string;
}
