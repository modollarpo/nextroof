import { Controller, Get, Post, Param, Body, UseGuards, Request, Query } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';

@Controller('jobs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class JobsController {
  @Get()
  @Roles('contractor', 'agent', 'property_manager', 'admin', 'super_admin')
  async list(@Request() req: any, @Query() query: any) {
    // TODO: Implement job listing
    return { results: [], total: 0 };
  }

  @Get('mine')
  @Roles('contractor')
  async myJobs(@Request() req: any) {
    return { results: [], total: 0 };
  }

  @Post(':id/accept')
  @Roles('contractor')
  async accept(@Param('id') id: string, @Request() req: any) {
    return { success: true };
  }

  @Post(':id/start')
  @Roles('contractor')
  async start(@Param('id') id: string, @Request() req: any) {
    return { success: true };
  }

  @Post(':id/complete')
  @Roles('contractor')
  async complete(@Param('id') id: string, @Request() req: any) {
    return { success: true };
  }
}
