import {
  IsString, IsEmail, IsOptional, IsUUID, IsNumber,
  IsArray, IsObject, IsDateString, Min, IsNotEmpty, IsEnum,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateLeadDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  propertyId?: string;

  @ApiProperty()
  @IsUUID()
  agentId: string;

  @ApiProperty()
  @IsString() @IsNotEmpty()
  source: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  budget?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  budgetCurrency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  tags?: string[];
}

export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional() @IsString()
  stage?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  score?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  tags?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  lostReason?: string;
}

export class UpdateLeadStageDto {
  @ApiProperty()
  @IsString() @IsNotEmpty()
  stage: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsObject()
  metadata?: Record<string, any>;
}

export class ScheduleViewingDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  leadId?: string;

  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  agentId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  clientId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  scheduledAt?: Date;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  date?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  time?: string;

  @ApiPropertyOptional({ enum: ['inPerson', 'virtual'] })
  @IsOptional() @IsEnum(['inPerson', 'virtual'])
  viewingType?: 'inPerson' | 'virtual';

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  virtualUrl?: string;
}

export class UpdateViewingStatusDto {
  @ApiProperty({ enum: ['confirmed', 'completed', 'cancelled', 'no_show'] })
  @IsEnum(['confirmed', 'completed', 'cancelled', 'no_show'])
  status: 'confirmed' | 'completed' | 'cancelled' | 'no_show';

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;
}

export class SubmitOfferDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  leadId?: string;

  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  clientId?: string;

  @ApiProperty()
  @IsNumber() @Min(0)
  amount: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  currency?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber() @Min(0)
  depositAmount?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  conditions?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  expiresAt?: Date;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  financingType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  financing?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  message?: string;
}

export class UpdateOfferStatusDto {
  @ApiProperty({ enum: ['accepted', 'rejected', 'countered'] })
  @IsEnum(['accepted', 'rejected', 'countered'])
  status: 'accepted' | 'rejected' | 'countered';

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  counterAmount?: number;
}

export class RespondOfferDto {
  @ApiProperty({ enum: ['accepted', 'rejected', 'countered'] })
  @IsEnum(['accepted', 'rejected', 'countered'])
  response: 'accepted' | 'rejected' | 'countered';

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  counterAmount?: number;
}

export class UpdateSaleProgressionDto {
  @ApiProperty()
  @IsString() @IsNotEmpty()
  stage: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  notes?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  completedChecks?: string[];
}

export class CreateCrmCommunicationDto {
  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  leadId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsUUID()
  clientId?: string;

  @ApiProperty({ enum: ['email', 'sms', 'whatsapp', 'call', 'note'] })
  @IsEnum(['email', 'sms', 'whatsapp', 'call', 'note'])
  channel: 'email' | 'sms' | 'whatsapp' | 'call' | 'note';

  @ApiProperty({ enum: ['inbound', 'outbound'] })
  @IsEnum(['inbound', 'outbound'])
  direction: 'inbound' | 'outbound';

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  subject?: string;

  @ApiProperty()
  @IsString() @IsNotEmpty()
  body: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  threadId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsArray() @IsString({ each: true })
  attachments?: string[];
}
