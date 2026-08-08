import { IsString, IsOptional, IsArray, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConnectIntegrationDto {
  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  config?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  apiKey?: string;
}

export class GenerateApiKeyDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  scopes?: string[];
}
