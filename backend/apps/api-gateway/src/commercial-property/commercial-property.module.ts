import { Module } from '@nestjs/common';
import { CommercialPropertyController } from './commercial-property.controller';
import { CommercialPropertyService } from './commercial-property.service';
@Module({ controllers: [CommercialPropertyController], providers: [CommercialPropertyService], exports: [CommercialPropertyService] })
export class CommercialPropertyModule {}
