import { Module } from '@nestjs/common';
import { ShortLetController } from './short-let.controller';
import { ShortLetService } from './short-let.service';
@Module({ controllers: [ShortLetController], providers: [ShortLetService], exports: [ShortLetService] })
export class ShortLetModule {}
