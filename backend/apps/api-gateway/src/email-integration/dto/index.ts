import { IsString, IsOptional, IsEnum, IsBoolean, IsArray, IsDateString, IsInt, IsEmail, ValidateNested, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConnectEmailDto {
  @ApiProperty({ enum: ['gmail', 'outlook', 'imap', 'exchange'] })
  @IsEnum(['gmail', 'outlook', 'imap', 'exchange'])
  provider: string;

  @ApiProperty() @IsEmail() email: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  accessToken?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  refreshToken?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  imapHost?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(65535)
  imapPort?: number;

  @ApiPropertyOptional() @IsOptional() @IsString()
  smtpHost?: string;

  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(65535)
  smtpPort?: number;
}

export class SendEmailDto {
  @ApiProperty({ type: [String] }) @IsArray() @IsEmail({}, { each: true }) to: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsEmail({}, { each: true }) cc?: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() @IsEmail({}, { each: true }) bcc?: string[];
  @ApiProperty() @IsString() subject: string;
  @ApiProperty() @IsString() body: string;
  @ApiPropertyOptional() @IsOptional() @IsString() bodyHtml?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() attachments?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() templateId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() clientId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() propertyId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() threadId?: string;
  @ApiPropertyOptional({ type: Object }) @IsOptional() templateVariables?: Record<string, string>;
}

export class CreateEmailTemplateDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ enum: ['lead', 'viewing', 'offer', 'maintenance', 'compliance', 'marketing', 'general'] })
  @IsEnum(['lead', 'viewing', 'offer', 'maintenance', 'compliance', 'marketing', 'general'])
  category: string;
  @ApiProperty() @IsString() subject: string;
  @ApiProperty({ type: 'text' }) @IsString() bodyHtml: string;
  @ApiPropertyOptional({ type: 'text' }) @IsOptional() @IsString() bodyText?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() variables?: string[];
}

export class UpdateEmailTemplateDto {
  @ApiPropertyOptional() @IsOptional() @IsString() name?: string;
  @ApiPropertyOptional({ enum: ['lead', 'viewing', 'offer', 'maintenance', 'compliance', 'marketing', 'general'] })
  @IsOptional() @IsEnum(['lead', 'viewing', 'offer', 'maintenance', 'compliance', 'marketing', 'general'])
  category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() subject?: string;
  @ApiPropertyOptional({ type: 'text' }) @IsOptional() @IsString() bodyHtml?: string;
  @ApiPropertyOptional({ type: 'text' }) @IsOptional() @IsString() bodyText?: string;
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @IsArray() variables?: string[];
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
}

export class FilterEmailsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() category?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() leadId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() clientId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() propertyId?: string;
  @ApiPropertyOptional({ enum: ['inbound', 'outbound'] }) @IsOptional() @IsEnum(['inbound', 'outbound']) direction?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isRead?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateFrom?: string;
  @ApiPropertyOptional() @IsOptional() @IsDateString() dateTo?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(100) limit?: number;
}

export class SyncEmailDto {
  @ApiPropertyOptional() @IsOptional() @IsString() connectionId?: string;
  @ApiPropertyOptional() @IsOptional() @IsInt() @Min(1) @Max(90) daysBack?: number;
}
