import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, HttpCode, DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { MessagingService } from './messaging.service';

@ApiTags('Messaging') @ApiBearerAuth()
@Controller('messaging') @UseGuards(JwtAuthGuard, RolesGuard)
export class MessagingController {
  constructor(private readonly svc: MessagingService) {}

  /** List all conversations for current user */
  @Get('conversations')
  listConversations(
    @CurrentUser('sub') uid: string,
    @AgencyId() agencyId: string,
    @Query('page',  new DefaultValuePipe(1),  ParseIntPipe) page:  number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.svc.listConversations(uid, agencyId, page, limit);
  }

  /** Create or retrieve a conversation */
  @Post('conversations')
  createConversation(
    @CurrentUser('sub') uid: string,
    @AgencyId() agencyId: string,
    @Body() body: {
      participantIds: string[];
      context?: { type: string; refId?: string; title?: string };
    },
  ) {
    return this.svc.getOrCreateConversation({
      agencyId,
      initiatorId:    uid,
      participantIds: body.participantIds,
      context:        body.context as any,
    });
  }

  /** Get single conversation */
  @Get('conversations/:id')
  getConversation(@Param('id') id: string, @CurrentUser('sub') uid: string) {
    return this.svc.getConversation(id, uid);
  }

  /** Get messages for a conversation */
  @Get('conversations/:id/messages')
  getMessages(
    @Param('id') id: string,
    @CurrentUser('sub') uid: string,
    @Query('page',  new DefaultValuePipe(1),  ParseIntPipe) page:  number,
    @Query('limit', new DefaultValuePipe(30), ParseIntPipe) limit: number,
  ) {
    return this.svc.getMessages(id, uid, page, limit);
  }

  /** Mark conversation as read */
  @Post('conversations/:id/read') @HttpCode(204)
  markRead(@Param('id') id: string, @CurrentUser('sub') uid: string) {
    return this.svc.markRead(id, uid);
  }

  /** Delete a message */
  @Delete('conversations/:convId/messages/:msgId') @HttpCode(204)
  deleteMessage(
    @Param('convId') convId: string,
    @Param('msgId')  msgId:  string,
    @CurrentUser('sub') uid: string,
  ) {
    return this.svc.deleteMessage(convId, msgId, uid);
  }

  /** Total unread count */
  @Get('unread')
  getUnread(@CurrentUser('sub') uid: string) {
    return this.svc.getTotalUnread(uid);
  }

  /** Presence for a list of user IDs */
  @Post('presence')
  getPresence(@Body('userIds') userIds: string[]) {
    return this.svc.getPresence(userIds);
  }
}
