import { IsString, IsOptional, IsNumber, IsBoolean, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PortalSearchDto {
  @ApiProperty()
  @IsString()
  postcode: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsIn(['rent', 'sale'])
  listingType?: 'rent' | 'sale';
}

export class ScrapePortalDto {
  @ApiProperty()
  @IsString()
  postcode: string;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsNumber()
  bedrooms?: number;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  propertyType?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsIn(['rent', 'sale'])
  listingType?: string;
}

export class ScreenshotListingDto {
  @ApiProperty()
  @IsString()
  url: string;
}

export class VerifyRegistrationDto {
  @ApiProperty()
  @IsString()
  registrationNumber: string;
}

export class VerifyCardDto {
  @ApiProperty()
  @IsString()
  cardNumber: string;
}

export class VerifyCertificateDto {
  @ApiProperty()
  @IsString()
  certificateNumber: string;
}

export class VerifyMemberDto {
  @ApiProperty()
  @IsString()
  memberId: string;
}

export class VerifyTrustMarkDto {
  @ApiProperty()
  @IsString()
  trustMarkId: string;
}

export class VerifyAllDto {
  @ApiProperty()
  @IsString()
  contractorId: string;

  @ApiProperty()
  @IsString()
  trade: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  gasSafeRegistrationNumber?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  cscsCardNumber?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  niceicCertificateNumber?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  checkatradeMemberId?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  trustMarkId?: string;
}

export class PostcodeQueryDto {
  @ApiProperty()
  @IsString()
  postcode: string;
}

export class AddressQueryDto {
  @ApiProperty()
  @IsString()
  address: string;
}

export class UrlQueryDto {
  @ApiProperty()
  @IsString()
  url: string;
}

export class ScrapeAgencyDto {
  @ApiProperty()
  @IsString()
  url: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  platform?: string;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  scrapeListings?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  scrapeContact?: boolean;

  @ApiPropertyOptional()
  @IsOptional() @IsBoolean()
  scrapeBranches?: boolean;
}

export class ScrapeAgencyListingsDto {
  @ApiProperty()
  @IsString()
  url: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  platform?: string;
}
