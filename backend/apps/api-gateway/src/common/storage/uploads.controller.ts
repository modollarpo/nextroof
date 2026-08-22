import { Controller, Get, Param, Res, NotFoundException, Logger } from '@nestjs/common';
import { Response } from 'express';
import * as path from 'path';
import * as fs from 'fs/promises';
import { ConfigService } from '@nestjs/config';
import { Public } from '../decorators/public.decorator';

@Controller('uploads')
export class UploadsController {
  private readonly logger = new Logger(UploadsController.name);
  private readonly uploadDir: string;

  // MIME type map for common file types
  private readonly MIME: Record<string, string> = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
    '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
    '.ico': 'image/x-icon', '.bmp': 'image/bmp', '.tiff': 'image/tiff',
  };

  constructor(private readonly config: ConfigService) {
    this.uploadDir = config.get('LOCAL_STORAGE_DIR', '/tmp/nextroof-uploads');
  }

  @Public()
  @Get('*')
  async serve(@Param('0') filePath: string, @Res() res: Response) {
    const safe = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
    const fullPath = path.join(this.uploadDir, safe);

    if (!fullPath.startsWith(this.uploadDir)) {
      throw new NotFoundException('Invalid path');
    }

    try {
      await fs.access(fullPath);
    } catch {
      throw new NotFoundException('File not found');
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = this.MIME[ext] ?? 'application/octet-stream';

    res.set({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });

    res.sendFile(fullPath);
  }
}
