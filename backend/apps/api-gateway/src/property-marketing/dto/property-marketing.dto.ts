import {
  IsString, IsOptional, IsEnum, IsNumber, IsArray, IsBoolean,
  IsDateString, IsObject, Min,
} from 'class-validator';

// ── Campaign DTOs ────────────────────────────────────────────

export class CreateCampaignDto {
  @IsString() propertyId: string;
  @IsString() name: string;
  @IsEnum(['portal_syndication', 'social_media', 'email_blast', 'featured_listing', 'brochure'])
  campaignType: string;
  @IsArray() @IsString({ each: true }) channels: string[];
  @IsOptional() @IsNumber() @Min(0) budget?: number;
  @IsOptional() @IsObject() targetAudience?: Record<string, any>;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
}

export class UpdateCampaignDto {
  @IsOptional() @IsString() name?: string;
  @IsOptional() @IsEnum(['draft', 'scheduled', 'running', 'paused', 'completed']) status?: string;
  @IsOptional() @IsNumber() @Min(0) budget?: number;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsObject() metadata?: Record<string, any>;
}

export class ScheduleSocialPostDto {
  @IsString() propertyId: string;
  @IsEnum(['facebook', 'instagram', 'linkedin']) channelType: string;
  @IsString() content: string;
  @IsOptional() @IsArray() @IsString({ each: true }) mediaUrls?: string[];
  @IsOptional() @IsDateString() scheduledAt?: string;
}

export class CreateEmailCampaignDto {
  @IsOptional() @IsString() propertyId?: string;
  @IsString() name: string;
  @IsString() subject: string;
  @IsString() bodyHtml: string;
  @IsOptional() @IsObject() recipientSegment?: Record<string, any>;
}

export class GetMarketingAnalyticsDto {
  @IsOptional() @IsString() campaignId?: string;
  @IsOptional() @IsString() propertyId?: string;
  @IsOptional() @IsDateString() dateFrom?: string;
  @IsOptional() @IsDateString() dateTo?: string;
  @IsOptional() @IsEnum(['day', 'week', 'month']) groupBy?: string;
}

export class SyncToPortalsDto {
  @IsString() propertyId: string;
  @IsOptional() @IsArray() @IsString({ each: true }) channels?: string[];
  @IsOptional() @IsBoolean() forceSync?: boolean;
}

export class GenerateContentDto {
  @IsString() propertyId: string;
  @IsEnum(['portal', 'social', 'email', 'brochure']) channel: string;
  @IsOptional() @IsString() additionalContext?: string;
}

export class BulkSyncDto {
  @IsArray() @IsString({ each: true }) propertyIds: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) channels?: string[];
}
