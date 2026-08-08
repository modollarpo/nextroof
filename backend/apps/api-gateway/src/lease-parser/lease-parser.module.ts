import { Module } from '@nestjs/common';
import { LeaseParserController } from './lease-parser.controller';
import { LeaseParserService } from './lease-parser.service';

@Module({
  controllers: [LeaseParserController],
  providers:   [LeaseParserService],
  exports:     [LeaseParserService],
})
export class LeaseParserModule {}
