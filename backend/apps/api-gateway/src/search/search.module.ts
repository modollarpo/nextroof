import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { SearchConversation, SearchEvent, Property } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([SearchConversation, SearchEvent, Property]),
  ],
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
