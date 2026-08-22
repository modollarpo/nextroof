import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GuestyController } from './guesty.controller';
import { GuestyService } from './guesty.service';
import { GuestyAdapter } from './guesty.adapter';
import { Property, Media } from '../../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([Property, Media]),
  ],
  controllers: [GuestyController],
  providers: [GuestyService, GuestyAdapter],
  exports: [GuestyService, GuestyAdapter],
})
export class GuestyModule {}
