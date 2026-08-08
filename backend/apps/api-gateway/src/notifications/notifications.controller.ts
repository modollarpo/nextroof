import { Controller, Get, Patch, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('Notifications') @ApiBearerAuth()
@Controller('notifications') @UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly notifs: NotificationsService) {}

  @Get()
  getInApp(
    @CurrentUser('sub') uid: string,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) { return this.notifs.getInAppNotifications(uid, limit); }

  @Patch(':id/read') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer') @HttpCode(204)
  markRead(@Param('id') id: string, @CurrentUser('sub') uid: string) {
    return this.notifs.markRead(uid, id);
  }

  @Patch('read-all') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer') @HttpCode(200)
  markAllRead(@CurrentUser('sub') uid: string) {
    return this.notifs.markAllRead(uid);
  }
}
