// ============================================================
// NextRoof — Public Directory Controller
// Public (no-auth) directory endpoints for agents, agencies and
// regional market context. Mirrors the Houzez model where every
// property belongs to an agency and is assigned to a specific agent.
// ============================================================
import {
  Controller, Get, Param, Query, UseGuards, ParseUUIDPipe,
  DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { DirectoryService, DirectoryFilters } from './directory.service';

@ApiTags('Directory')
@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class DirectoryController {
  constructor(private readonly directory: DirectoryService) {}

  @Get('agents')
  @Public()
  agents(
    @Query('region') region?: string,
    @Query('name') name?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
    @Query('limit', new DefaultValuePipe(12), ParseIntPipe) limit?: number,
  ) {
    return this.directory.getAgents({ region, name, page, limit } as DirectoryFilters);
  }

  @Get('agents/:id')
  @Public()
  agentDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.directory.getAgentDetail(id);
  }

  @Get('agencies')
  @Public()
  agencies(
    @Query('region') region?: string,
    @Query('name') name?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
    @Query('limit', new DefaultValuePipe(12), ParseIntPipe) limit?: number,
  ) {
    return this.directory.getAgencies({ region, name, page, limit } as DirectoryFilters);
  }

  @Get('agencies/:id')
  @Public()
  agencyDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.directory.getAgencyDetail(id);
  }
}

@ApiTags('Directory')
@Controller('market-context')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MarketContextController {
  constructor(private readonly directory: DirectoryService) {}

  @Get()
  @Public()
  list() {
    return this.directory.listMarkets();
  }

  @Get(':code')
  @Public()
  one(@Param('code') code: string) {
    return this.directory.getMarket(code);
  }
}
