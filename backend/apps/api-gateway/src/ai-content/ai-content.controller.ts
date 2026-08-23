import { Controller, Post, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AiPlanGuard } from '../common/guards/ai-plan.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AiUsage } from '../common/decorators/ai-usage.decorator';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { AIContentService, DescriptionRequest } from './ai-content.service';

@ApiTags('AI Content')
@Controller('ai-content')
@UseGuards(JwtAuthGuard, RolesGuard, AiPlanGuard)
export class AIContentController {
  constructor(private readonly aiContentService: AIContentService) {}

  @Post('description')
  @Roles('agent','property_manager','admin','super_admin')
  @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 3.00 })
  @ApiOperation({ summary: 'Generate AI property description' })
  async generateDescription(@Body() data: DescriptionRequest) {
    return this.aiContentService.generatePropertyDescription(data);
  }

  @Post('descriptions')
  @Roles('agent','property_manager','admin','super_admin')
  @AiUsage({ rateLimitPerMinute: 3, dailySpendCap: 3.00 })
  @ApiOperation({ summary: 'Generate multiple description styles' })
  async generateMultipleStyles(@Body() data: DescriptionRequest) {
    return this.aiContentService.generateMultipleStyles(data);
  }

  @Post('social')
  @Roles('agent','property_manager','admin','super_admin')
  @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 2.00 })
  @ApiOperation({ summary: 'Generate social media posts' })
  async generateSocialPosts(@Body() data: DescriptionRequest) {
    return this.aiContentService.generateSocialPosts(data);
  }

  @Post('email')
  @Roles('agent','property_manager','admin','super_admin')
  @AiUsage({ rateLimitPerMinute: 5, dailySpendCap: 2.00 })
  @ApiOperation({ summary: 'Generate email campaign' })
  async generateEmailCampaign(@Body() data: DescriptionRequest) {
    return this.aiContentService.generateEmailCampaign(data);
  }
}
