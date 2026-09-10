import {
  IsString, IsEmail, IsOptional, IsIn, IsNotEmpty, IsArray, IsUUID,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class CreateAgencyDto {
  @ApiProperty({ example: 'Acme Estates' })
  @IsString() @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'acme-estates' })
  @IsOptional() @IsString()
  slug?: string;

  @ApiPropertyOptional({ enum: ['starter', 'growth', 'enterprise'] })
  @IsOptional() @IsIn(['starter', 'growth', 'enterprise'])
  plan?: string;
}

export class UpdateAgencyDto extends PartialType(CreateAgencyDto) {}

export class BulkCreateAgentsDto {
  @ApiProperty({ example: 'YouMove' })
  @IsString() @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'info@your-move.co.uk' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'London' })
  @IsString() @IsNotEmpty()
  region: string;

  @ApiProperty({ example: 'https://www.your-move.co.uk' })
  @IsString() @IsNotEmpty()
  website: string;

  @ApiPropertyOptional({ example: 'John' })
  @IsOptional() @IsString()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Doe' })
  @IsOptional() @IsString()
  lastName?: string;
}

export class BulkCreateAgentsResponseDto {
  @ApiProperty()
  created: Array<{ email: string; userId: string; agencyId: string }>;
  @ApiProperty()
  failed: Array<{ email: string; reason: string }>;
  @ApiProperty()
  total: number;
}

export class InviteTeamMemberDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'agent' })
  @IsString() @IsNotEmpty()
  role: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  lastName?: string;
}

// ── Bulk Operations DTOs ──────────────────────────────────────────

export class BulkRoleChangeDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({ example: 'agent' })
  @IsString() @IsNotEmpty()
  role: string;
}

export class BulkStatusChangeDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({ example: 'active', enum: ['active', 'suspended', 'disabled'] })
  @IsString() @IsNotEmpty()
  status: string;
}

export class BulkDeleteDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];
}

export class BulkPublishDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];
}

export class BulkModerateDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({ example: 'approve', enum: ['approve', 'reject', 'flag', 'archive'] })
  @IsString() @IsNotEmpty()
  action: string;

  @ApiPropertyOptional({ example: 'Admin bulk moderation' })
  @IsOptional() @IsString()
  reason?: string;
}

export class BulkSuspendDto {
  @ApiProperty({ example: ['uuid1', 'uuid2'] })
  @IsArray()
  @IsUUID('4', { each: true })
  ids: string[];

  @ApiProperty({ example: 'Admin bulk action' })
  @IsString() @IsNotEmpty()
  reason: string;
}
