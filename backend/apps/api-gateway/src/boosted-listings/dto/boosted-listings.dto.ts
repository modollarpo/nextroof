import { IsString, IsOptional, IsUUID, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBoostDto {
  @ApiProperty()
  @IsUUID()
  propertyId: string;

  @ApiProperty({ enum: ['featured', 'premium', 'spotlight'] })
  @IsIn(['featured', 'premium', 'spotlight'])
  boostType: string;

  @ApiProperty({ enum: ['daily', 'weekly', 'monthly'] })
  @IsIn(['daily', 'weekly', 'monthly'])
  duration: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString()
  regionCode?: string;
}
