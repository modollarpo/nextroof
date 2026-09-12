import { Controller, Get, Patch, Post, Delete, Param, Query, Body, UseGuards, DefaultValuePipe, ParseIntPipe, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { NotificationsService } from './notifications.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';

export interface PushSubscriptionDto {
  endpoint: string;
  p256dh: string;
  auth: string;
  platform?: 'browser';
}

@ApiTags('Notifications') @ApiBearerAuth()
@Controller('notifications') @UseGuards(JwtAuthGuard, RolesGuard)
export class NotificationsController {
  constructor(private readonly notifs: NotificationsService) {}

  @Get('push/vapid-public-key')
  @Public()
  @ApiOperation({ summary: 'VAPID public key for Web Push subscriptions' })
  async getVapidPublicKey() { return { publicKey: this.notifs.getVapidPublicKey() }; }

  @Post('push/register')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer')
  @ApiOperation({ summary: 'Register a Web Push subscription for this user' })
  async registerPush(
    @CurrentUser('sub') uid: string,
    @Body() sub: PushSubscriptionDto,
  ) {
    if (!sub?.endpoint || !sub?.p256dh || !sub?.auth) {
      return { ok: false, error: 'endpoint, p256dh and auth are required' };
    }
    const registered = await this.notifs.registerPushDevice(uid, {
      endpoint: sub.endpoint, p256dh: sub.p256dh, auth: sub.auth, platform: sub.platform || 'browser',
    });
    return { ok: registered, registered: true };
  }

  @Delete('push/register')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer')
  @ApiOperation({ summary: 'Remove a Web Push subscription' })
  async unregisterPush(
    @CurrentUser('sub') uid: string,
    @Body() body: { endpoint: string },
  ) {
    await this.notifs.unregisterPushDevice(uid, body?.endpoint);
    return { ok: true };
  }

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
