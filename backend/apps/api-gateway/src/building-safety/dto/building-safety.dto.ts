import { IsString, IsOptional, IsNumber, IsUUID } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

export class RegisterBuildingSafetyDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiProperty()
  @IsString()
  buildingName: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  buildingAddress?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  buildingHeight?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  buildingStories?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  buildingUse?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  responsiblePerson?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  responsiblePersonEmail?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  accountablePerson?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  principalContractor?: string;
}

export class UpdateBuildingSafetyDto extends PartialType(RegisterBuildingSafetyDto) {}
