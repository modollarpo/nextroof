import { Controller, Post, Get, Body, UploadedFile, UseInterceptors, Res, Header, UseGuards } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { BulkUploadService } from './bulk-upload.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Bulk Upload')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('bulk-upload')
export class BulkUploadController {
  constructor(private readonly bulkUploadService: BulkUploadService) {}

  @Post('parse')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Parse CSV/Excel file for preview' })
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
    },
  })
  async parseFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      return { error: 'No file provided' };
    }

    let parsed;
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      parsed = await this.bulkUploadService.parseCSV(file.buffer);
    } else if (
      file.mimetype.includes('spreadsheet') ||
      file.originalname.endsWith('.xlsx') ||
      file.originalname.endsWith('.xls')
    ) {
      parsed = await this.bulkUploadService.parseExcel(file.buffer);
    } else {
      return { error: 'Unsupported file format. Please upload CSV or Excel.' };
    }

    const valid = parsed.filter(p => p.valid);
    const invalid = parsed.filter(p => !p.valid);

    return {
      summary: {
        totalRows: parsed.length,
        validRows: valid.length,
        warnings: parsed.filter(p => (p.warnings?.length ?? 0) > 0).length,
        errors: invalid.length,
      },
      properties: valid.slice(0, 10).map(p => ({
        address: p.addressLine1 ?? p.line1 ?? '',
        propertyType: p.propertyType,
        bedrooms: p.bedrooms,
        price: p.price,
        listingType: p.listingType,
        errors: p.errors ?? [],
        warnings: p.warnings ?? [],
      })),
      errors: invalid.slice(0, 20).map((p, i) => ({
        row: i + 1,
        message: (p.errors ?? []).join('; '),
      })),
    };
  }

  @Post('import')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Import bulk-uploaded properties' })
  async importProperties(@Body() body: { agencyId: string; properties: any[] }) {
    const { agencyId, properties } = body;
    const result = await this.bulkUploadService.bulkImport(agencyId, properties ?? []);
    return result;
  }

  @Get('template')
  @Public()
  @ApiOperation({ summary: 'Download CSV template' })
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="nextroof_property_template.csv"')
  downloadTemplate(@Res() res: Response) {
    const template = this.bulkUploadService.getTemplate();
    res.send(template);
  }
}
