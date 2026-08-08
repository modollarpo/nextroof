import { Controller, Get, Post, Delete, Put, Body, Param, Query, UseGuards, ParseUUIDPipe, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiConsumes } from '@nestjs/swagger';
import { LeaseParserService } from './lease-parser.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId, CurrentUser } from '../common/decorators/decorators';

@ApiTags('Lease Parser') @ApiBearerAuth()
@Controller('lease-parser') @UseGuards(JwtAuthGuard, RolesGuard)
export class LeaseParserController {
  constructor(private readonly svc: LeaseParserService) {}

  @Post('parse')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Upload and AI-parse a lease document' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 20 * 1024 * 1024 } }))
  parse(
    @UploadedFile() file: Express.Multer.File,
    @Body('propertyId', ParseUUIDPipe) propertyId: string,
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.parse(agencyId, userId, propertyId, file);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List parsed leases' })
  list(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.list(agencyId, q);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Lease parsing statistics for the agency' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get parsed lease detail' })
  getOne(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getOne(id, agencyId);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a parsed lease record and its file' })
  delete(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.delete(id, agencyId);
  }

  @Put(':id/reparse')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Re-run AI parsing on an existing lease document' })
  reparse(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.reparse(id, agencyId);
  }
}
