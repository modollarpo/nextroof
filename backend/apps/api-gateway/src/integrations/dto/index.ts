import { IsString, IsEnum, IsOptional, IsBoolean, IsObject, ValidateNested, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class SyncPropertyDto {
  @IsString()
  integrationId: string;

  @IsString()
  propertyId: string;

  @IsEnum(['inbound', 'outbound'])
  direction: 'inbound' | 'outbound';

  @IsOptional()
  @IsBoolean()
  forceFullSync?: boolean;
}

export class BulkSyncDto {
  @IsString()
  agencyId: string;

  @IsEnum(['inbound', 'outbound'])
  direction: 'inbound' | 'outbound';

  @IsOptional()
  @IsInt()
  @Min(1)
  batchSize?: number;

  @IsOptional()
  @IsString()
  propertyIds?: string[];
}

export class ConnectIntegrationDto {
  @IsString()
  integrationId: string;

  @IsString()
  agencyId: string;

  @IsObject()
  credentials: Record<string, any>;

  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;
}

export class WebhookDto {
  @IsObject()
  payload: Record<string, any>;

  @IsString()
  signature: string;

  @IsOptional()
  @IsString()
  eventType?: string;
}

export class RetryFailedDto {
  @IsString()
  agencyId: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxRetries?: number;
}
