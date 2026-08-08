import { Module } from '@nestjs/common';
import { KikiChatController } from './kiki-chat.controller';
import { KikiChatService } from './kiki-chat.service';

@Module({
  controllers: [KikiChatController],
  providers:   [KikiChatService],
  exports:     [KikiChatService],
})
export class KikiChatModule {}
