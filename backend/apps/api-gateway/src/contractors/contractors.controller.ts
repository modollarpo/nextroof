import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ContractorsService } from './contractors.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { RegisterContractorDto, UpdateContractorDto, CreateJobDto, CompleteJobDto, RateJobDto } from './dto/contractors.dto';

@ApiTags('Contractors') @ApiBearerAuth()
@Controller() @UseGuards(JwtAuthGuard, RolesGuard)
export class ContractorsController {
  constructor(private readonly con: ContractorsService) {}

  @Get('contractors') @Public()
  list(@Query('trades') trades: string, @Query('regionCode') regionCode: string, @Query('status') status: string, @Query('page') page: string, @Query('limit') limit: string) {
    return this.con.listContractors({
      trades: trades ? trades.split(',') : undefined,
      regionCode: regionCode || undefined,
      status: status || undefined,
      page: page ? +page : undefined,
      limit: limit ? +limit : undefined,
    });
  }

  @Get('contractors/nearby') @Public()
  nearby(@Query('lat') lat: string, @Query('lon') lon: string, @Query('radiusKm') r: string, @Query('trades') trades: string, @Query('minRating') mr: string, @Query('maxHourlyRate') hr: string, @Query('regionCodes') rc: string, @Query('limit') limit: string, @Query('page') page: string) {
    return this.con.findNearbyContractors(+lat, +lon, +r || 10, trades ? trades.split(',') : [], {
      minRating: mr ? +mr : undefined,
      maxHourlyRate: hr ? +hr : undefined,
      regionCodes: rc ? rc.split(',') : [],
      limit: limit ? +limit : undefined,
      page: page ? +page : undefined,
    });
  }

  @Get('contractors/match') @Roles('agent','property_manager','admin','super_admin')
  matchForProperty(@Query('propertyId') pid: string, @Query('trades') trades: string, @Query('radiusKm') r: string, @Query('minRating') mr: string, @Query('limit') limit: string) {
    return this.con.matchContractorsForProperty(pid, {
      trades: trades ? trades.split(',') : [],
      radiusKm: r ? +r : 10,
      minRating: mr ? +mr : undefined,
      limit: limit ? +limit : undefined,
    });
  }

  /** Current contractor's own profile (resolved from JWT) */
  @Get('contractors/me')
  myProfile(@CurrentUser('sub') uid: string) { return this.con.getContractorByUserId(uid); }

  @Get('contractors/:id')
  getOne(@Param('id', ParseUUIDPipe) id: string) { return this.con.getContractor(id); }

  @Post('contractors') @Roles('contractor','admin','super_admin')
  register(@Body() dto: RegisterContractorDto, @CurrentUser('sub') uid: string) { return this.con.registerContractor({ ...dto as any, userId: uid }); }

  @Patch('contractors/:id') @Roles('contractor','admin','super_admin')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateContractorDto, @CurrentUser('sub') uid: string) { return this.con.updateContractor(id, dto as any, uid); }

  @Post('contractors/:id/verify') @Roles('admin','super_admin')
  verify(@Param('id', ParseUUIDPipe) id: string) { return this.con.verifyContractor(id); }

  @Post('jobs') @Roles('agent','property_manager','admin','super_admin')
  createJob(@Body() dto: CreateJobDto) { return this.con.createJob(dto as any); }

  @Get('jobs') @Roles('agent','property_manager','admin','super_admin')
  getJobs(@AgencyId() aid: string, @Query() q: any) { return this.con.getJobs(aid, q); }

  @Get('jobs/mine') @Roles('contractor')
  async myJobs(@CurrentUser('sub') uid: string, @Query('status') status?: string) {
    // Job.contractorId references Contractor.id, not the user id — resolve first
    const contractor = await this.con.getContractorByUserId(uid).catch(() => null);
    if (!contractor) return [];
    return this.con.getContractorJobs(contractor.id, status);
  }

  @Post('jobs/:id/assign') @Roles('agent','property_manager','admin','super_admin')
  assign(@Param('id', ParseUUIDPipe) id: string, @Body('contractorId') cid: string, @AgencyId() aid: string) { return this.con.assignContractor(id, cid, aid); }

  @Post('jobs/:id/accept') @HttpCode(200) @Roles('contractor')
  accept(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.con.acceptJob(id, uid); }

  @Post('jobs/:id/start') @HttpCode(200) @Roles('contractor')
  start(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) { return this.con.startJob(id, uid); }

  @Post('jobs/:id/complete') @HttpCode(200) @Roles('contractor')
  complete(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CompleteJobDto, @CurrentUser('sub') uid: string) { return this.con.completeJob(id, uid, dto as any); }

  @Post('jobs/:id/verify-and-pay') @HttpCode(200) @Roles('agent','property_manager','admin','super_admin')
  verifyPay(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string, @AgencyId() aid: string) { return this.con.verifyAndPay(id, uid, aid); }

  @Post('jobs/:id/rate') @HttpCode(204) @Roles('agent','property_manager','admin','super_admin')
  rate(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RateJobDto, @CurrentUser('sub') uid: string, @AgencyId() aid: string) {
    return this.con.rateJob(id, uid, dto.rating, dto.review, aid);
  }
}
