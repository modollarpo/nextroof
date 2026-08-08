import {
  IsString, IsOptional, IsEnum, IsNumber, IsArray, IsBoolean,
  IsDateString, IsObject, Min,
} from 'class-validator';

// ── Send Info Sheet DTOs ─────────────────────────────────────

export class SendInfoSheetDto {
  @IsString() tenancyId: string;
  @IsString() infoSheetTypeId: string;
  @IsOptional() @IsString() tenantId?: string;
  @IsOptional() @IsEnum(['email', 'post', 'hand_delivered', 'portal']) deliveryMethod?: string;
  @IsOptional() @IsString() customMessage?: string;
}

export class BulkSendInfoSheetsDto {
  @IsArray() @IsString({ each: true }) tenancyIds: string[];
  @IsOptional() @IsString() infoSheetTypeId?: string;
  @IsOptional() @IsEnum(['email', 'post', 'hand_delivered', 'portal']) deliveryMethod?: string;
}

export class AcknowledgeInfoSheetDto {
  @IsString() recordId: string;
  @IsString() tenantId: string;
  @IsOptional() @IsString() notes?: string;
}

// ── Status DTOs ──────────────────────────────────────────────

export class GetInfoSheetStatusDto {
  @IsOptional() @IsString() tenancyId?: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsString() agencyId?: string;
}

// ── Template DTOs ────────────────────────────────────────────

export class CreateInfoSheetTemplateDto {
  @IsString() infoSheetTypeId: string;
  @IsString() name: string;
  @IsString() contentHtml: string;
  @IsOptional() @IsString() contentText?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) variables?: string[];
}

export class UpdateInfoSheetTemplateDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsString() contentHtml?: string;
  @IsOptional() @IsString() contentText?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) variables?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class GetAuditHistoryDto {
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
}
