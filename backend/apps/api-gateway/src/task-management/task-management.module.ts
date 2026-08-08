import { Module } from '@nestjs/common';

import { TypeOrmModule } from '@nestjs/typeorm';

import { TaskManagementService } from './task-management.service';

import { TaskManagementController } from './task-management.controller';

import { Task, TaskComment, TaskActivity } from './task-management.entity';

import { KafkaModule } from '../kafka/kafka.module';
import { AiModule } from '../common/ai/ai.module';
import { TokenUsage } from '../common/entities/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TokenUsage]),
    AiModule,    TypeOrmModule.forFeature([Task, TaskComment, TaskActivity,]),    KafkaModule,  ],  controllers: [TaskManagementController],  providers: [TaskManagementService],  exports: [TaskManagementService],})
export class TaskManagementModule {}