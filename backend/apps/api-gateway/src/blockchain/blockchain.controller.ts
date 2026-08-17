import { Controller, Get, Post, Body, Param, Query, UseGuards, Req, Inject, BadRequestException, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom } from 'rxjs';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { BlockchainService } from './blockchain.service';

@Controller('blockchain')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BlockchainController {
  constructor(
    @Inject('BLOCKCHAIN_SERVICE') private readonly blockchainClient: ClientProxy,
    private readonly blockchainService: BlockchainService,
  ) {}

  @Get('documents')
  documents(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    return this.blockchainService.listDocuments({
      category,
      search,
      limit: Number.isFinite(parsedLimit) && parsedLimit! > 0 ? parsedLimit : 50,
    });
  }

  @Post('anchor')
  @Roles('agent','property_manager','admin','super_admin')
  @UseInterceptors(FileInterceptor('document'))
  anchor(@UploadedFile() file: Express.Multer.File, @Body() body: any, @Req() req: any) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Document file is required');
    }
    const payload = {
      propertyId: body.propertyId,
      documentType: body.documentType ?? 'title_deed',
      documentContent: file.buffer,
      documentName: file.originalname || 'document.pdf',
      metadata: {
        propertyAddress: '',
        countryCode: 'GB',
        submittedBy: req.user.id,
      },
      submittedBy: req.user.id,
      agencyId: req.user.agencyId,
    };
    return firstValueFrom(this.blockchainClient.send({ cmd: 'blockchain.anchor' }, payload));
  }

  @Get('property/:propertyId/anchors')
  getAnchors(@Param('propertyId') id: string) { 
    return firstValueFrom(this.blockchainClient.send({ cmd: 'blockchain.getPropertyAnchors' }, id));
  }

  @Get('anchors')
  async listAnchors(
    @Req() req: any,
    @Query('agencyId') agencyId?: string,
    @Query('propertyId') propertyId?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? parseInt(limit, 10) : undefined;
    const anchors = await firstValueFrom(this.blockchainClient.send(
      { cmd: 'blockchain.listAnchors' },
      {
        agencyId: agencyId ?? req.user.agencyId,
        propertyId,
        limit: Number.isFinite(parsedLimit) && parsedLimit! > 0 ? parsedLimit : 100,
      },
    ));
    return anchors;
  }

  @Post('verify/:anchorId')
  @Roles('agent','property_manager','admin','super_admin')
  verify(@Param('anchorId') id: string, @Req() req: any) {
    return firstValueFrom(this.blockchainClient.send({ cmd: 'blockchain.verify' }, { anchorId: id, userId: req.user.id, ip: req.ip }));
  }

  @Get('lookup/:hash')
  lookup(@Param('hash') hash: string) { 
    return firstValueFrom(this.blockchainClient.send({ cmd: 'blockchain.lookup' }, hash));
  }

  @Post(':anchorId/revoke')
  @Roles('agent','property_manager','admin','super_admin')
  revoke(@Param('anchorId') id: string, @Body() body: { reason: string }, @Req() req: any) {
    return firstValueFrom(this.blockchainClient.send({ cmd: 'blockchain.revoke' }, { anchorId: id, reason: body.reason, userId: req.user.id }));
  }
}
