import {
  IsString, IsOptional, IsEnum, IsNumber, IsArray, IsBoolean,
  IsDateString, IsObject, Min,
} from 'class-validator';

// ── Batch DTOs ───────────────────────────────────────────────

export class CreateConversionBatchDto {
  @IsString() name: string;
  @IsEnum(['ast_to_periodic', 'periodic_to_fixed', 'custom']) conversionType: string;
  @IsOptional() @IsArray() @IsString({ each: true }) tenancyIds?: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) propertyIds?: string[];
  @IsOptional() @IsDateString() scheduledDate?: string;
  @IsOptional() @IsString() templateId?: string;
}

export class RunConversionDto {
  @IsDateString() effectiveDate: string;
  @IsOptional() @IsNumber() @Min(0) noticePeriodDays?: number;
  @IsOptional() @IsString() templateId?: string;
}

export class GetConversionStatusDto {
  @IsString() batchId: string;
}

export class FilterConversionsDto {
  @IsOptional() @IsString() batchId?: string;
  @IsOptional() @IsEnum(['pending', 'processing', 'completed', 'failed', 'skipped']) status?: string;
  @IsOptional() @IsString() tenancyId?: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsNumber() @Min(1) page?: number;
  @IsOptional() @IsNumber() @Min(1) limit?: number;
}

// ── Template DTOs ────────────────────────────────────────────

export class CreateConversionTemplateDto {
  @IsString() name: string;
  @IsEnum(['ast_to_periodic', 'periodic_to_fixed', 'custom']) conversionType: string;
  @IsString() templateContent: string;
  @IsOptional() @IsArray() @IsString({ each: true }) variables?: string[];
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

export class UpdateConversionTemplateDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() templateContent?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) variables?: string[];
  @IsOptional() @IsBoolean() isDefault?: boolean;
  @IsOptional() @IsBoolean() isActive?: boolean;
}
