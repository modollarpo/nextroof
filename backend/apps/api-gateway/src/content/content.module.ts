import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContentPost } from './entities/content-post.entity';
import { ContentService } from './content.service';
import { ContentController } from './content.controller';
import { BlogController } from './blog.controller';

@Module({
  imports: [TypeOrmModule.forFeature([ContentPost])],
  controllers: [ContentController, BlogController],
  providers: [ContentService],
})
export class ContentModule {}
