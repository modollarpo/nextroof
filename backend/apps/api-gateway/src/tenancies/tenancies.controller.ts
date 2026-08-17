import { MaintenanceTriageService } from '../vision/maintenance-triage.service';
import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, Res, UploadedFiles, UseInterceptors, BadRequestException } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { TenanciesService } from './tenancies.service';
import { StorageService } from '../common/storage/storage.interface';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateTenancyDto, EndTenancyDto, RaiseRentDto, RaiseMaintenanceDto, UpdateMaintenanceStatusDto, SharePassportDto } from './dto/tenancies.dto';

@ApiTags('Tenancies') @ApiBearerAuth()
@Controller('tenancies') @UseGuards(JwtAuthGuard, RolesGuard)
export class TenanciesController {
  constructor(
    private readonly ten: TenanciesService,
    private readonly triage: MaintenanceTriageService,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  @Post() @Roles('agent','property_manager','admin','super_admin')
  create(@Body() dto: CreateTenancyDto) { return this.ten.createTenancy(dto as any); }

  @Get('mine')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  getMine(@CurrentUser('sub') uid: string, @CurrentUser('role') role: string) { return this.ten.getTenanciesForUser(uid, role); }

  @Get() @Roles('agent','property_manager','admin','super_admin')
  getAll(@AgencyId() aid: string, @Query() q: any) { return this.ten.getTenanciesForAgency(aid, q); }

  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string, @CurrentUser('role') role: string) {
    return this.ten.getTenancy(id, uid, role);
  }

  @Post(':id/activate') @Roles('agent','property_manager','admin','super_admin')
  activate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) { return this.ten.activateTenancy(id, aid); }

  @Post(':id/end') @Roles('agent','property_manager','admin','super_admin')
  end(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EndTenancyDto, @AgencyId() aid: string) {
    return this.ten.endTenancy(id, new Date(dto.endDate), dto.reason, aid);
  }

  @Post(':id/raise-rent') @Roles('agent','property_manager','admin','super_admin')
  raiseRent(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RaiseRentDto, @AgencyId() aid: string) {
    return this.ten.raiseRent(id, dto as any, aid);
  }

  @Get(':id/rent-schedule')
  rentSchedule(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.ten.getRentSchedule(id, uid); }

  @Post(':id/maintenance')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  raiseMaintenance(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RaiseMaintenanceDto, @AgencyId() aid: string) {
    return this.ten.raiseMaintenance({ ...dto as any, tenancyId: id }, aid);
  }

  /** Tenant-facing: resolves active tenancy from JWT, no tenancyId needed in body */
  @Post('maintenance')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  raiseMaintenanceSelf(@Body() dto: RaiseMaintenanceDto, @CurrentUser('sub') uid: string, @AgencyId() aid: string) {
    return this.ten.raiseMaintenanceForUser(uid, dto as any, aid);
  }

  @Get('maintenance/all') @Roles('agent','property_manager','admin','super_admin')
  getMaintenance(@AgencyId() aid: string, @Query() q: any) { return this.ten.getMaintenanceRequests(aid, q); }

  /** Tenant/landlord-facing: their own tenancies' maintenance requests */
  @Get('maintenance/mine')
  getMyMaintenance(@CurrentUser('sub') uid: string, @CurrentUser('role') role: string) {
    return this.ten.getMaintenanceRequestsForUser(uid, role);
  }

  @Patch('maintenance/:id/status') @Roles('agent','property_manager','admin','super_admin')
  updateMaintenance(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMaintenanceStatusDto, @AgencyId() aid: string) {
    return this.ten.updateMaintenanceStatus(id, dto.status as any, dto.notes, aid);
  }
  /** Tenant Passport — portable rental credit score */
  @Get('passport/mine')
  getMyPassport(@CurrentUser('sub') uid: string) {
    return this.ten.getTenantPassport(uid);
  }

  @Post('passport/share')
  @Roles('agent','property_manager','admin','super_admin')
  sharePassport(
    @CurrentUser('sub') uid: string,
    @Body() dto: SharePassportDto,
  ) {
    return this.ten.sharePassport(uid, dto.agentEmail);
  }

  @Get('passport/pdf')
  async downloadPassport(
    @CurrentUser('sub') uid: string,
    @Res() res: any,
  ) {
    const pdf = await this.ten.generatePassportPdf(uid);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="nextroof-passport.pdf"');
    res.send(pdf);
  }


  /** AI maintenance photo triage — call before raising a request */
  @Post('maintenance/triage')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  triagePhotos(@Body() dto: { photoUrls: string[]; description: string }) {
    return this.triage.triageFromPhotos(dto.photoUrls, dto.description);
  }

  /** Upload maintenance photos (returns public URLs to pass to raiseMaintenance.photos) */
  @Post('maintenance/photos')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  @UseInterceptors(FilesInterceptor('photos', 5, { limits: { fileSize: 8 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { photos: { type: 'array', items: { type: 'string', format: 'binary' } } } } })
  async uploadMaintenancePhotos(
    @AgencyId() agencyId: string,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    if (!files?.length) throw new BadRequestException('No photos provided');
    for (const f of files) {
      if (!f.mimetype.startsWith('image/')) throw new BadRequestException('Only image files are allowed');
    }

    const bucket = this.config.get('STORAGE_MAINTENANCE_BUCKET', 'maintenance');
    const base = this.config.get('STORAGE_PUBLIC_BASE_URL', '');

    const urls = await Promise.all(files.map(async (file) => {
      const ext = (file.originalname.match(/\.([a-zA-Z0-9]+)$/) ?? [])[1] ?? 'jpg';
      const key = `maintenance/${agencyId}/${Date.now()}-${Math.random().toString(36).slice(2, 6)}.${ext}`;
      const uploaded = await this.storage.upload(bucket, key, file.buffer, {
        contentType: file.mimetype,
        public: true,
      });
      return uploaded.url || uploaded.signedUrl || `${base.replace(/\/+$/, '')}/${key}`;
    }));

    return { urls };
  }

}
