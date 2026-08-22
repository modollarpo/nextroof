import {
  IsString, IsOptional, IsIn, IsNotEmpty, IsBoolean,
  IsArray, IsDateString, IsNumber,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PartialType } from '@nestjs/mapped-types';

const CATEGORIES = [
  'AI & PropTech', 'Legislation', 'Finance', 'Compliance',
  'Company News', 'Market Insights', 'How-To Guides', 'Product Updates',
];

export class CreatePostDto {
  @ApiProperty({ example: 'How AI is transforming UK property management' })
  @IsString() @IsNotEmpty()
  title: string;

  @ApiPropertyOptional({ example: 'ai-transforming-property-management' })
  @IsOptional() @IsString()
  slug?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  excerpt?: string;

  @ApiProperty({ example: 'Full article content in markdown...' })
  @IsString() @IsNotEmpty()
  body: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  coverImageUrl?: string;

  @ApiPropertyOptional({ enum: CATEGORIES })
  @IsOptional() @IsIn(CATEGORIES)
  category?: string;

  @ApiPropertyOptional({ example: ['AI', 'proptech', 'rent arrears'] })
  @IsOptional() @IsArray()
  tags?: string[];

  @ApiPropertyOptional({ enum: ['draft', 'scheduled', 'published', 'archived'] })
  @IsOptional() @IsIn(['draft', 'scheduled', 'published', 'archived'])
  status?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsDateString()
  scheduledFor?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  seoTitle?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  seoDescription?: string;

  @ApiPropertyOptional({ example: ['property management AI', 'UK proptech'] })
  @IsOptional() @IsArray()
  seoKeywords?: string[];

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  featured?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  svgContent?: string;
}

export class UpdatePostDto extends PartialType(CreatePostDto) {}
