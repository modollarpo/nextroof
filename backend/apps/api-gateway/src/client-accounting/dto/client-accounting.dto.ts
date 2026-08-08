import { IsString, IsOptional, IsNumber, IsEnum, IsArray, IsDateString, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLedgerDto {
  @IsString() agencyId: string;
  @IsString() clientId: string;
  @IsString() clientType: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsString() currency: string;
}

export class RecordEntryDto {
  @IsEnum(['debit', 'credit']) type: string;
  @IsString() category: string;
  @IsOptional() @IsString() reference?: string;
  @IsOptional() @IsString() description?: string;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsOptional() @IsString() invoiceId?: string;
}

export class CreateInvoiceDto {
  @IsString() agencyId: string;
  @IsString() clientId: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems: InvoiceLineItemDto[];
  @IsNumber() @Min(0) subtotal: number;
  @IsNumber() @Min(0) vatAmount: number;
  @IsNumber() @Min(0) vatRate: number;
  @IsNumber() @Min(0) total: number;
  @IsString() currency: string;
  @IsOptional() @IsDateString() dueAt?: string;
  @IsOptional() @IsString() notes?: string;
}

export class InvoiceLineItemDto {
  @IsString() description: string;
  @IsNumber() @Min(0) quantity: number;
  @IsNumber() @Min(0) unitPrice: number;
  @IsNumber() @Min(0) amount: number;
}

export class UpdateInvoiceDto {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsDateString() dueAt?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InvoiceLineItemDto)
  lineItems?: InvoiceLineItemDto[];
}

export class RecordInvoicePaymentDto {
  @IsString() paymentReference: string;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsDateString() paidAt?: string;
}

export class GenerateStatementDto {
  @IsDateString() periodStart: string;
  @IsDateString() periodEnd: string;
}
