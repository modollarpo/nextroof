import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe, UploadedFile, UploadedFiles, UseInterceptors, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { PropertiesService } from './properties.service';
import { NeighborhoodService } from './neighborhood.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { StorageService } from '../common/storage/storage.interface';
import { ConfigService } from '@nestjs/config';
import { CreateSavedSearchDto, CreatePropertyDto, UpdatePropertyDto, SaveVirtualTourDto } from './dto/properties.dto';

@ApiTags('Properties')
@Controller('properties') @UseGuards(JwtAuthGuard, RolesGuard)
export class PropertiesController {
  constructor(
    private readonly props: PropertiesService,
    private readonly neighborhood: NeighborhoodService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  @Get('search') @Public()
  search(@Query('regionCode') regionCode: string, @Query('currency') currency: string, @Query() q: any) {
    return this.props.search({ ...q, regionCode, currency });
  }

  @Get('geocode')
  @Public()
  async geocode(@Query('q') query: string) {
    if (!query) throw new BadRequestException('Query parameter "q" is required');
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1&countrycodes=gb,ng,gh,ke,za,us`;
    const res = await fetch(url, { headers: { 'User-Agent': 'NextRoof/1.0' } });
    const results = await res.json() as Array<{ lat: string; lon: string; display_name: string }>;
    if (!results.length) return { lat: null, lon: null, displayName: null };
    return {
      lat: parseFloat(results[0].lat),
      lon: parseFloat(results[0].lon),
      displayName: results[0].display_name,
    };
  }

  @Get('saved') @ApiBearerAuth()
  getSaved(@CurrentUser('sub') uid: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number) {
    return this.props.getSavedProperties(uid, page);
  }

  @Post('saved-searches') @ApiBearerAuth()
  createSavedSearch(@CurrentUser('sub') uid: string, @Body() dto: CreateSavedSearchDto) {
    return this.props.createSavedSearch(uid, dto.filters, (dto.alertFrequency ?? 'instant') as any);
  }

  @Get('saved-searches') @ApiBearerAuth()
  getSavedSearches(@CurrentUser('sub') uid: string) {
    return this.props.getSavedSearches(uid);
  }

  @Delete('saved-searches/:id') @ApiBearerAuth() @HttpCode(204)
  deleteSavedSearch(@CurrentUser('sub') uid: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.props.deleteSavedSearch(uid, id);
  }

  @Get() @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  list(
    @CurrentUser('sub') uid: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(12), ParseIntPipe) limit: number,
    @Query('keywords') keywords?: string,
  ) {
    return this.props.listAgencyProperties(uid, { page, limit, keywords });
  }

  @Get('my') @ApiBearerAuth()
  getMy(@CurrentUser('sub') uid: string) {
    return this.props.getMyProperties(uid);
  }

  @Get(':id') @Public()
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid?: string) {
    return this.props.getProperty(id, uid);
  }

  // ── Neighborhood Intelligence (Azure OpenAI + OpenStreetMap) ──
  @Get(':id/neighborhood') @Public()
  getNeighborhood(@Param('id', ParseUUIDPipe) id: string) {
    return this.neighborhood.getNeighborhood(id);
  }

  // ── EPC Insights (Azure OpenAI + UK EPC Open Data API) ────────
  @Get(':id/epc-insights') @Public()
  getEpcInsights(@Param('id', ParseUUIDPipe) id: string) {
    return this.neighborhood.getEpcInsights(id);
  }

  @Post() @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  create(@Body() dto: CreatePropertyDto, @AgencyId() aid: string, @CurrentUser() user: any) {
    return this.props.createProperty(dto as any, aid, user);
  }

  @Post('import-from-portal') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Import a scraped portal listing as a new property with images' })
  async importFromPortal(@Body() dto: {
    portal: string;
    title?: string;
    address: string;
    postcode: string;
    price: number;
    priceFrequency?: string;
    bedrooms?: number;
    bathrooms?: number;
    propertyType?: string;
    description?: string;
    images?: string[];
    url?: string;
    features?: string[];
    epc?: string;
  }, @AgencyId() aid: string, @CurrentUser() user: any) {
    return this.props.importFromPortalListing(dto, aid, user);
  }

  @Patch(':id') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePropertyDto, @AgencyId() aid: string) { return this.props.updateProperty(id, dto as any, aid); }

  @Post(':id/publish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('portalChannels') portalChannels: string[],
    @AgencyId() aid: string,
  ) { return this.props.publishProperty(id, aid, portalChannels); }

  @Post(':id/unpublish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin')
  unpublish(@Param('id', ParseUUIDPipe) id: string, @Body('reason') reason: string, @AgencyId() aid: string) {
    return this.props.unpublishProperty(id, reason, aid);
  }

  @Post(':id/save') @ApiBearerAuth() @HttpCode(204)
  save(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.saveProperty(id, uid); }

  @Delete(':id/save') @ApiBearerAuth() @HttpCode(204)
  unsave(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.unsaveProperty(id, uid); }

  // ── Virtual Tour ──────────────────────────────────────────
  @Get(':id/virtual-tour') @Public()
  getVirtualTour(@Param('id', ParseUUIDPipe) id: string) {
    return this.props.getVirtualTour(id);
  }

  @Post(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin')
  saveVirtualTour(
    @Param('id', ParseUUIDPipe) id:  string,
    @Body()                    dto: SaveVirtualTourDto,
    @AgencyId()                aid:  string,
  ) {
    return this.props.saveVirtualTour(id, dto, aid);
  }

  @Delete(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin') @HttpCode(204)
  deleteVirtualTour(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.props.deleteVirtualTour(id, aid);
  }

  // ── Property images (multi-file upload) ──────────────────────
  @Post(':id/images')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @UseInterceptors(FilesInterceptor('images', 20, { limits: { fileSize: 10 * 1024 * 1024 } }))
  async uploadImages(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @AgencyId() aid: string,
  ) {
    if (!files?.length) throw new BadRequestException('No image files provided');
    for (const f of files) {
      if (!f.mimetype.startsWith('image/')) {
        throw new BadRequestException(`File "${f.originalname}" is not an image`);
      }
    }
    const bucket = this.config.get('STORAGE_IMAGES_BUCKET', 'property-images');
    const base = this.config.get('STORAGE_PUBLIC_BASE_URL', 'https://storage.nextroof.co.uk');
    const results: Array<{ url: string; mediaId: string }> = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const safeName = f.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const key = `property-images/${id}/${Date.now()}-${i}-${safeName}`;
      await this.storage.upload(bucket, key, f.buffer, { contentType: f.mimetype, public: true });
      const url = `${base.replace(/\/+$/, '')}/${key}`;
      const media = await this.props.addImage(id, aid, url, f.originalname, f.size, i === 0, i);
      results.push({ url, mediaId: media.id });
    }

    // Invalidate property cache
    await this.props.invalidateCache(id);
    return { images: results, total: results.length };
  }

  @Delete(':id/images/:mediaId')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  async deleteImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @AgencyId() aid: string,
  ) {
    await this.props.deleteImage(id, mediaId, aid);
  }

  @Patch(':id/images/:mediaId')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  async updateImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @Body() body: { caption?: string; sortOrder?: number; isPrimary?: boolean },
    @AgencyId() aid: string,
  ) {
    return this.props.updateImage(id, mediaId, aid, body);
  }

  // ── Property video (MP4 upload + stream; no transcoding) ──────
  @Post(':id/videos')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @UseInterceptors(FileInterceptor('video', { limits: { fileSize: 200 * 1024 * 1024 } }))
  async uploadVideo(
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
    @AgencyId() aid: string,
  ) {
    if (!file) throw new BadRequestException('No video file provided');
    if (!file.mimetype.startsWith('video/')) {
      throw new BadRequestException('Uploaded file must be a video');
    }

    const bucket = this.config.get('STORAGE_VIDEOS_BUCKET', 'property-videos');
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const key = `property-videos/${id}/${Date.now()}-${safeName}`;

    await this.storage.upload(bucket, key, file.buffer, {
      contentType: file.mimetype,
      public: true,
    });

    // Prefer the public custom domain (mirrors how seeded docs are served),
    // falling back to the raw blob URL returned by the storage service.
    const base = this.config.get('STORAGE_PUBLIC_BASE_URL', 'https://storage.nextroof.co.uk');
    const url = `${base.replace(/\/+$/, '')}/${key}`;

    const videos = await this.props.addVideo(id, url);
    return { url, videos };
  }
}
