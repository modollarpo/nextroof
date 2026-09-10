import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { CommercialPropertyService } from './commercial-property.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';
import { Public } from '../common/decorators/public.decorator';
import { CreateCommercialPropertyDto, UpdateCommercialPropertyDto, CreateCommercialLeaseDto } from './dto/commercial-property.dto';

@ApiTags('Commercial Property') @ApiBearerAuth()
@Controller('commercial') @UseGuards(JwtAuthGuard, RolesGuard)
export class CommercialPropertyController {
  constructor(private readonly svc: CommercialPropertyService) {}
  @Post('properties') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Register a commercial property' })
  create(@Body() dto: CreateCommercialPropertyDto, @AgencyId() a: string) { return this.svc.create(a, dto); }
  @Get('properties') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'List commercial properties' })
  list(@AgencyId() a: string, @Query() q: any) { return this.svc.list(a, q); }

  @Get('public') @Public() @ApiOperation({ summary: 'Public list of commercial properties' })
  publicList(@Query() q: any) { return this.svc.listPublic(q); }
  @Get('properties/stats') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Commercial property stats' })
  getStats(@AgencyId() a: string) { return this.svc.getStats(a); }
  @Get('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'Get commercial property detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.getOne(id, a); }
  @Put('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Update commercial property' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCommercialPropertyDto, @AgencyId() a: string) { return this.svc.update(id, a, dto); }
  @Delete('properties/:id') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Delete commercial property' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.delete(id, a); }
  @Post('leases') @Roles('agent','property_manager', 'admin', 'super_admin') @ApiOperation({ summary: 'Create a commercial lease' })
  createLease(@Body() dto: CreateCommercialLeaseDto, @AgencyId() a: string) { return this.svc.createLease(a, dto); }
  @Get('leases') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'List commercial leases' })
  listLeases(@AgencyId() a: string, @Query() q: any) { return this.svc.listLeases(a, q); }
  @Get('leases/:id') @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord') @ApiOperation({ summary: 'Get commercial lease detail' })
  getLease(@Param('id', ParseUUIDPipe) id: string, @AgencyId() a: string) { return this.svc.getLease(id, a); }
}
