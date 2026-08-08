import { Controller, Get } from '@nestjs/common';
import { KikiServiceService } from './kiki-service.service';

@Controller()
export class KikiServiceController {
  constructor(private readonly kikiServiceService: KikiServiceService) {}

  @Get()
  getHello(): string {
    return this.kikiServiceService.getHello();
  }
}
