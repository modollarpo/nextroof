import { IsString, IsOptional, IsArray, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateTemplateDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  description?: string;

  @ApiProperty()
  @IsString()
  category: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  triggerType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  triggerConfig?: Record<string, unknown>;

  @ApiProperty()
  @IsArray()
  steps: any[];
}

export class UpdateTemplateDto extends PartialType(CreateTemplateDto) {}

export class TriggerWorkflowDto {
  @ApiProperty()
  @IsString()
  templateId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  triggeredBy?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  triggerEntityType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  triggerEntityId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  contextData?: Record<string, unknown>;
}
