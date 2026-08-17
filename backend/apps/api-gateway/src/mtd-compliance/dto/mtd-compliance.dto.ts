import { IsString, IsOptional, IsNumber, IsDateString, Min } from 'class-validator';

export class CreateVatReturnDto {
  @IsString() agencyId: string;
  @IsString() periodKey: string;
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
  @IsNumber() @Min(0) totalSales: number;
  @IsNumber() @Min(0) totalExempt: number;
  @IsNumber() @Min(0) totalVatDue: number;
  @IsNumber() @Min(0) totalVatReclaimed: number;
  @IsNumber() @Min(0) netVatDue: number;
  @IsOptional() @IsDateString() dueAt?: string;
  @IsOptional() @IsString() vrn?: string;
}

export class CreateIncomeTaxEstimateDto {
  @IsString() agencyId: string;
  @IsString() userId: string;
  @IsString() taxYear: string;
  @IsOptional() quarterlyEstimates?: any;
  @IsNumber() @Min(0) totalIncome: number;
  @IsNumber() @Min(0) totalExpenses: number;
  @IsNumber() taxableProfit: number;
  @IsNumber() @Min(0) estimatedTax: number;
}
