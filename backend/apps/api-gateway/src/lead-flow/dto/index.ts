import {
  IsString, IsOptional, IsEnum, IsNumber, IsBoolean,
  IsArray, IsUUID, Min, Max, IsDateString, ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateLeadFlowRuleDto {
  @IsString() name: string;
  @IsNumber() @Min(1) @Max(10) priority: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() conditions?: Record<string, any>;
  @IsOptional() actions?: Record<string, any>;
}

export class UpdateLeadFlowRuleDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsNumber() @Min(1) @Max(10) priority?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() conditions?: Record<string, any>;
  @IsOptional() actions?: Record<string, any>;
}

export class TriggerLeadFlowDto {
  @IsString() source: string;
  @IsOptional() @IsUUID() propertyId?: string;
  @IsOptional() @IsUUID() clientId?: string;
  @IsString() channel: string;
  @IsOptional() payload?: Record<string, any>;
}

export class UpdateSlaConfigDto {
  @IsNumber() @Min(1) @Max(1440) responseTimeMinutes: number;
  @IsNumber() @Min(1) @Max(1440) escalationTimeMinutes: number;
  @IsNumber() @Min(1) @Max(10) maxEscalations: number;
}

export class FilterLeadFlowExecutionsDto {
  @IsOptional() @IsUUID() ruleId?: string;
  @IsOptional() @IsUUID() leadId?: string;
  @IsOptional() @IsBoolean() slaMet?: boolean;
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
  @IsOptional() @IsNumber() @Min(1) page?: number;
  @IsOptional() @IsNumber() @Min(1) limit?: number;
}

export class FilterLeadFlowAssignmentsDto {
  @IsOptional() @IsString() slaStatus?: string;
  @IsOptional() @IsUUID() agentId?: string;
  @IsOptional() @IsNumber() @Min(1) page?: number;
  @IsOptional() @IsNumber() @Min(1) limit?: number;
}
