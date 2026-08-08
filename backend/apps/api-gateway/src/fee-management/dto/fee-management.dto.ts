import { IsString, IsOptional, IsNumber, IsEnum, IsBoolean, IsArray, IsDateString, Min } from 'class-validator';

export class CreateFeeStructureDto {
  @IsString() agencyId: string;
  @IsString() name: string;
  @IsOptional() @IsString() description?: string;
  @IsEnum(['management', 'letting', 'sale', 'renewal', 'setup', 'admin']) feeType: string;
  @IsEnum(['percentage', 'fixed', 'tiered', 'hybrid']) calculationType: string;
  @IsNumber() @Min(0) baseRate: number;
  @IsOptional() tiers?: any;
  @IsString() currency: string;
  @IsBoolean() vatApplicable: boolean;
  @IsNumber() @Min(0) vatRate: number;
  @IsEnum(['monthly', 'quarterly', 'annually', 'one_off', 'on_event']) frequency: string;
}

export class CalculateFeeDto {
  @IsString() feeStructureId: string;
  @IsNumber() @Min(0) baseAmount: number;
  @IsOptional() @IsString() clientId?: string;
  @IsOptional() @IsString() discountCode?: string;
}

export class CreateFeeAgreementDto {
  @IsString() agencyId: string;
  @IsString() clientId: string;
  @IsString() propertyId: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsString() feeStructureId: string;
  @IsNumber() @Min(0) agreedRate: number;
  @IsNumber() @Min(0) agreedAmount: number;
  @IsString() currency: string;
  @IsNumber() @Min(0) discountPercent: number;
  @IsNumber() @Min(0) discountAmount: number;
  @IsDateString() startDate: string;
  @IsOptional() @IsDateString() endDate?: string;
}

export class GenerateFeeInvoiceDto {
  @IsString() feeAgreementId: string;
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
  @IsOptional() @IsString() description?: string;
}

export class RecordFeePaymentDto {
  @IsString() paymentReference: string;
  @IsNumber() @Min(0) amount: number;
}

export class CreateFeeDiscountDto {
  @IsString() agencyId: string;
  @IsString() name: string;
  @IsEnum(['percentage', 'fixed_amount']) discountType: string;
  @IsNumber() @Min(0) value: number;
  @IsDateString() validFrom: string;
  @IsDateString() validUntil: string;
  @IsOptional() @IsNumber() maxUses?: number;
  @IsOptional() @IsArray() applicableFeeTypes?: string[];
  @IsOptional() @IsString() code?: string;
}

export class ValidateDiscountDto {
  @IsString() code: string;
  @IsString() feeType: string;
  @IsNumber() @Min(0) amount: number;
}
