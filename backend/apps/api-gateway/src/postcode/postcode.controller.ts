import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PostcodeService } from './postcode.service';

@ApiTags('Postcode')
@Controller('postcode')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PostcodeController {
  constructor(private readonly postcodeService: PostcodeService) {}

  @Get('lookup')
  @Public()
  @ApiOperation({ summary: 'Lookup addresses by postcode' })
  @ApiQuery({ name: 'postcode', required: true })
  @ApiQuery({ name: 'country', required: false, schema: { default: 'GB' } })
  async lookup(
    @Query('postcode') postcode: string,
    @Query('country') country: string = 'GB',
  ) {
    if (country === 'GB') {
      return this.postcodeService.lookupUK(postcode);
    }
    return this.postcodeService.lookupInternational(postcode, country);
  }

  @Get('uprn')
  @Public()
  @ApiOperation({ summary: 'Lookup property details by UPRN' })
  @ApiQuery({ name: 'uprn', required: true })
  async lookupByUPRN(@Query('uprn') uprn: string) {
    return this.postcodeService.lookupByUPRN(uprn);
  }

  @Get('geocode')
  @Public()
  @ApiOperation({ summary: 'Geocode an address to coordinates' })
  @ApiQuery({ name: 'address', required: true })
  async geocode(@Query('address') address: string) {
    return this.postcodeService.geocode(address);
  }

  @Get('reverse')
  @Public()
  @ApiOperation({ summary: 'Reverse geocode coordinates to address' })
  @ApiQuery({ name: 'lat', required: true })
  @ApiQuery({ name: 'lng', required: true })
  async reverseGeocode(
    @Query('lat') lat: number,
    @Query('lng') lng: number,
  ) {
    return this.postcodeService.reverseGeocode(lat, lng);
  }

  @Get('commute')
  @Public()
  @ApiOperation({ summary: 'Get commute time between two points via OSRM (free)' })
  @ApiQuery({ name: 'originLat', required: true })
  @ApiQuery({ name: 'originLng', required: true })
  @ApiQuery({ name: 'destLat', required: true })
  @ApiQuery({ name: 'destLng', required: true })
  @ApiQuery({ name: 'profile', required: false, schema: { default: 'driving', enum: ['driving', 'walking', 'cycling'] } })
  async commute(
    @Query('originLat') originLat: number,
    @Query('originLng') originLng: number,
    @Query('destLat') destLat: number,
    @Query('destLng') destLng: number,
    @Query('profile') profile: 'driving' | 'walking' | 'cycling' = 'driving',
  ) {
    return this.postcodeService.commuteTime(
      Number(originLat), Number(originLng),
      Number(destLat), Number(destLng),
      profile,
    );
  }
}
