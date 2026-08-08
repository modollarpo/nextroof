import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { PostcodeController } from './postcode.controller';
import { PostcodeService } from './postcode.service';

@Module({
  imports: [HttpModule],
  controllers: [PostcodeController],
  providers: [PostcodeService],
  exports: [PostcodeService],
})
export class PostcodeModule {}
