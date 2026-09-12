import { Controller, Post, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { I18nService, TranslateRequest } from './i18n.service';

@ApiTags('i18n')
@Controller('i18n')
export class I18nController {
  constructor(private readonly i18n: I18nService) {}

  @Post('translate')
  @Public()
  @ApiOperation({ summary: 'Translate texts to a target language via Azure AI Translator (Redis-cached)' })
  @ApiResponse({ status: 200, description: 'Translations returned' })
  async translate(@Body() req: TranslateRequest) {
    return this.i18n.translate(req);
  }
}