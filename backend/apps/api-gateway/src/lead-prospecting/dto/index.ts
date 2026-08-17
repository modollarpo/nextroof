import {
  IsString, IsOptional, IsEnum, IsArray, IsNumber,
  IsUUID, Min, Max, IsDateString, ValidateNested, IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateProspectingListDto {
  @IsString() name: string;
  @IsOptional() @IsString() description?: string;
  @IsString() targetArea: string;
  @IsOptional() @IsNumber() @Min(0) minPropertyValue?: number;
  @IsOptional() @IsNumber() @Min(0) maxPropertyValue?: number;
  @IsOptional() @IsArray() @IsString({ each: true }) propertyTypes?: string[];
  @IsUUID() agentId: string;
}

export class RunProspectingDto {
  @IsArray()
  @IsEnum(['email', 'sms', 'whatsapp', 'letter', 'phone'], { each: true })
  channels: string[];
  @IsOptional() @IsString() messageTemplate?: string;
  @IsOptional() @IsDateString() scheduleAt?: string;
}

export class UpdateOutreachStatusDto {
  @IsUUID() targetId: string;
  @IsEnum(['not_contacted', 'contacted', 'responded', 'viewing_booked', 'listed', 'declined', 'no_response'])
  status: string;
  @IsOptional() @IsString() notes?: string;
}

export class FilterProspectingTargetsDto {
  @IsOptional() @IsUUID() listId?: string;
  @IsOptional() @IsEnum(['not_contacted', 'contacted', 'responded', 'viewing_booked', 'listed', 'declined', 'no_response'])
  outreachStatus?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) minMatchScore?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) maxMatchScore?: number;
  @IsOptional() @IsString() sortBy?: string;
  @IsOptional() @IsNumber() @Min(1) page?: number;
  @IsOptional() @IsNumber() @Min(1) limit?: number;
}

export class SendOutreachDto {
  @IsEnum(['email', 'sms', 'whatsapp', 'letter', 'phone']) channel: string;
  @IsOptional() @IsString() templateId?: string;
  @IsOptional() @IsString() customMessage?: string;
  @IsOptional() @IsDateString() scheduleAt?: string;
}

export class BulkSendOutreachDto {
  @IsEnum(['email', 'sms', 'whatsapp', 'letter', 'phone']) channel: string;
  @IsOptional() @IsString() templateId?: string;
  @IsOptional() @IsString() customMessage?: string;
  @IsOptional() @IsDateString() scheduleAt?: string;
  @IsOptional() @IsNumber() @Min(0) @Max(100) minMatchScore?: number;
}

export class AnalyzeProspectingDto {
  @IsString() postcode: string;
  @IsOptional() @IsNumber() radius?: number;
}
