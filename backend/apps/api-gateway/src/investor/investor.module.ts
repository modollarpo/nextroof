import { Module } from '@nestjs/common';
import { InvestorService } from './investor.service';
import { InvestorController } from './investor.controller';
import { KafkaModule } from '../kafka/kafka.module';
@Module({ imports:[KafkaModule,
        
  ], controllers:[InvestorController], providers:[InvestorService], exports:[InvestorService] })
export class InvestorModule {}

