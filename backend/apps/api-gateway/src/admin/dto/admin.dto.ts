import {
  IsString, IsEmail, IsOptional, IsIn, IsNotEmpty,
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
