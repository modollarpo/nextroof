import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe, UploadedFile, UploadedFiles, UseInterceptors, BadRequestException, Logger } from '@nestjs/common';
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
  private readonly logger = new Logger(PropertiesController.name);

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

  @Post('geocode-bulk') @ApiBearerAuth() @Roles('admin','super_admin')
  async geocodeBulk() {
    return this.props.bulkGeocodeProperties();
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
    @CurrentUser() user: any,
    @AgencyId() aid: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(12), ParseIntPipe) limit: number,
    @Query('keywords') keywords?: string,
  ) {
    return this.props.listAgencyProperties({ id: uid, role: user?.role }, aid, { page, limit, keywords });
  }

  @Get('count') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  async getCount(@CurrentUser('sub') uid: string, @CurrentUser() user: any, @AgencyId() aid: string) {
    return this.props.getPropertyCount({ id: uid, role: user?.role }, aid);
  }

  @Get('my') @ApiBearerAuth()
  getMy(@CurrentUser('sub') uid: string) {
    return this.props.getMyProperties(uid);
  }

  @Get(':id') @Public()
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid?: string) {
    return this.props.getProperty(id, uid);
  }

  @Get(':id/dashboard') @ApiBearerAuth() @Roles('agent','property_manager','landlord','admin','super_admin')
  getOneDashboard(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string, @CurrentUser() user: any, @AgencyId() aid: string) {
    return this.props.getDashboardProperty(id, { id: uid, role: user?.role }, aid);
  }

  // ── Neighborhood Intelligence (Azure OpenAI + OpenStreetMap) ──
  @Get(':id/neighborhood') @Public()
  getNeighborhood(@Param('id') id: string) {
    return this.neighborhood.getNeighborhood(id);
  }

  // ── EPC Insights (Azure OpenAI + UK EPC Open Data API) ────────
  @Get(':id/epc-insights') @Public()
  getEpcInsights(@Param('id') id: string) {
    return this.neighborhood.getEpcInsights(id);
  }

  @Post() @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  create(@Body() dto: CreatePropertyDto, @AgencyId() aid: string, @CurrentUser() user: any) {
    return this.props.createProperty(dto as any, aid, user);
  }

  @Post('import-from-portal') @ApiBearerAuth() @Roles('admin','super_admin')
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
    floorPlans?: string[];
    councilTaxBand?: string;
    agentName?: string;
    agentPhone?: string;
    agentCompany?: string;
    agentEmail?: string;
    agencyId?: string;
  }, @AgencyId() aid: string, @CurrentUser() user: any) {
    const agencyId = this.resolveImportAgency((dto as any).agencyId, aid, user);
    return this.props.importFromPortalListing(dto, agencyId, user);
  }

  /** Admins/super_admins may not carry an agencyId on their JWT, so allow an
   *  explicit target agency from the request body; otherwise fall back to the
   *  decorator-resolved agencyId. */
  private resolveImportAgency(bodyAgencyId: string | undefined, aid: string, user: any): string {
    const role = String(user?.role || '').toLowerCase();
    if ((role === 'admin' || role === 'super_admin') && bodyAgencyId) return bodyAgencyId;
    return aid;
  }

  @Post('import-from-portal/bulk') @ApiBearerAuth() @Roles('admin','super_admin')
  @ApiOperation({ summary: 'Bulk import multiple portal listings' })
  async bulkImportFromPortal(@Body() dto: { listings: Array<{
    portal: string; title?: string; address: string; postcode: string;
    price: number; priceFrequency?: string; bedrooms?: number; bathrooms?: number;
    propertyType?: string; description?: string; images?: string[];
    url?: string; features?: string[]; epc?: string;
    floorPlans?: string[]; councilTaxBand?: string;
    agentName?: string; agentPhone?: string; agentCompany?: string; agentEmail?: string;
  }>, agencyId?: string }, @AgencyId() aid: string, @CurrentUser() user: any) {
    const resolvedAgencyId = this.resolveImportAgency((dto as any).agencyId, aid, user);
    const results: any[] = [];
    for (const listing of (dto.listings || [])) {
      try {
        const result = await this.props.importFromPortalListing(listing, resolvedAgencyId, user);
        results.push({ success: true, id: result.id, importedImages: result.importedImages, importedFloorPlans: result.importedFloorPlans, importedAgent: result.importedAgent });
      } catch (e: any) {
        this.logger.error(`Portal bulk import failed for "${listing.title || listing.address}": ${e?.message || e}`, e?.stack);
        results.push({ success: false, error: e.message, listing: listing.title || listing.address });
      }
    }
    return { total: dto.listings?.length || 0, imported: results.filter(r => r.success).length, failed: results.filter(r => !r.success).length, results };
  }

  @Get('agency-import/agencies') @Public()
  @ApiOperation({ summary: 'List agencies/portals available for Agency Import' })
  importableAgencies() {
    return this.props.getImportableAgencies();
  }

  @Post('agency-import') @ApiBearerAuth() @Roles('admin','super_admin')
  @ApiOperation({ summary: 'Bulk import agency listings in a postcode area into a target agency' })
  async agencyImport(@Body() dto: {
    portals?: string[];
    postcode: string;
    listingType?: 'rent' | 'sale';
    agencyId?: string;
    limit?: number;
  }, @AgencyId() aid: string, @CurrentUser() user: any) {
    const agencyId = this.resolveImportAgency((dto as any).agencyId, aid, user);
    return this.props.agencyImport({ ...dto, agencyId }, user);
  }

  @Patch(':id') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePropertyDto, @AgencyId() aid: string, @CurrentUser('sub') uid: string) { return this.props.updateProperty(id, dto as any, aid, uid); }

  @Post(':id/publish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('portalChannels') portalChannels: string[],
    @AgencyId() aid: string,
  ) { return this.props.publishProperty(id, aid, portalChannels); }

  @Post(':id/unpublish') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord')
  unpublish(@Param('id', ParseUUIDPipe) id: string, @Body('reason') reason: string, @AgencyId() aid: string) {
    return this.props.unpublishProperty(id, reason, aid);
  }

  @Delete(':id') @ApiBearerAuth() @Roles('agent','property_manager','admin','super_admin','landlord') @HttpCode(204)
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string, @CurrentUser() user: any) {
    return this.props.deleteProperty(id, aid, user);
  }

  @Post(':id/save') @ApiBearerAuth() @HttpCode(204)
  save(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.saveProperty(id, uid); }

  @Delete(':id/save') @ApiBearerAuth() @HttpCode(204)
  unsave(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.props.unsaveProperty(id, uid); }

  @Post(':id/brochure') @ApiBearerAuth() @HttpCode(200)
  @ApiOperation({ summary: 'Request a property brochure — agent is notified' })
  requestBrochure(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) {
    return this.props.requestBrochure(id, uid);
  }

  // ── Virtual Tour ──────────────────────────────────────────
  @Get(':id/virtual-tour') @Public()
  getVirtualTour(@Param('id', ParseUUIDPipe) id: string) {
    return this.props.getVirtualTour(id);
  }

  @Post(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  saveVirtualTour(
    @Param('id', ParseUUIDPipe) id:  string,
    @Body()                    dto: SaveVirtualTourDto,
    @AgencyId()                aid:  string,
  ) {
    return this.props.saveVirtualTour(id, dto, aid);
  }

  @Delete(':id/virtual-tour') @ApiBearerAuth() @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @HttpCode(204)
  deleteVirtualTour(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.props.deleteVirtualTour(id, aid);
  }

  // ── Property images (multi-file upload) ──────────────────────
  @Post(':id/images')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'landlord')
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
    const results: Array<{ url: string; mediaId: string }> = [];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const safeName = f.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
      const key = `property-images/${id}/${Date.now()}-${i}-${safeName}`;
      const uploaded = await this.storage.upload(bucket, key, f.buffer, { contentType: f.mimetype, public: true });
      const media = await this.props.addImage(id, aid, uploaded.url, f.originalname, f.size, i === 0, i);
      results.push({ url: uploaded.url, mediaId: media.id });
    }

    // Invalidate property cache
    await this.props.invalidateCache(id);
    return { images: results, total: results.length };
  }

  @Delete(':id/images/:mediaId')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'landlord')
  @HttpCode(204)
  async deleteImage(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mediaId', ParseUUIDPipe) mediaId: string,
    @AgencyId() aid: string,
    @CurrentUser('sub') uid: string,
  ) {
    await this.props.deleteImage(id, mediaId, aid, uid);
  }

  @Patch(':id/images/:mediaId')
  @ApiBearerAuth()
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'landlord')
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
  @Roles('agent', 'property_manager', 'admin', 'super_admin', 'landlord')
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

    const uploaded = await this.storage.upload(bucket, key, file.buffer, {
      contentType: file.mimetype,
      public: true,
    });

    const videos = await this.props.addVideo(id, uploaded.url);
    return { url: uploaded.url, videos };
  }
}
