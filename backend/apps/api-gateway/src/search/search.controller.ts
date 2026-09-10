import { Controller, Get, Post, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AiUsage } from '../common/decorators/ai-usage.decorator';
import { SearchService } from './search.service';

@Controller('search')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SearchController {
  constructor(private readonly svc: SearchService) {}

  @Get('autocomplete')
  @Public()
  autocomplete(@Query('q') q: string) {
    return this.svc.autocomplete(q);
  }

  @Post('conversational')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer')
  @AiUsage({ rateLimitPerMinute: 15, dailySpendCap: 2.00 })
  search(@Body() body: { query: string; sessionId: string; conversationId?: string }, @Req() req: any) {
    return this.svc.conversationalSearch(body.query, body.sessionId, req.user?.id, body.conversationId);
  }

  @Get('conversation/:id')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','buyer')
  getConversation(@Param('id') id: string) { return this.svc.getConversation(id); }
}
