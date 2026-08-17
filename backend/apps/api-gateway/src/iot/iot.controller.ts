import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { IoTService } from './iot.service';
import { RegisterDeviceDto, IngestTelemetryDto } from './dto/iot.dto';

@Controller('iot')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IoTController {
  constructor(private readonly svc: IoTService) {}

  @Post('devices')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  register(@Body() dto: RegisterDeviceDto, @Req() req: any) {
    return this.svc.registerDevice(dto.propertyId, req.user.agencyId, dto, req.user.id);
  }

  @Get('devices')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  listDevices(@Req() req: any, @Query('propertyId') propertyId?: string) {
    return this.svc.listDevices(req.user.agencyId, propertyId);
  }

  @Get('property/:propertyId/health')
  health(@Param('propertyId') id: string) { return this.svc.getPropertyDeviceHealth(id); }

  @Get('property/:propertyId/predictions')
  predictions(@Param('propertyId') id: string) { return this.svc.getPropertyPredictions(id); }

  @Post('telemetry')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  ingest(@Body() dto: IngestTelemetryDto) { return this.svc.ingestTelemetry(dto); }

  @Post('devices/:deviceId/predict')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  predict(@Param('deviceId') deviceId: string) {
    return this.svc.predictByDeviceId(deviceId);
  }
}
