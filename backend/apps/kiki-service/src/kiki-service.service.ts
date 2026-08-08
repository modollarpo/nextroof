import { Injectable } from '@nestjs/common';

@Injectable()
export class KikiServiceService {
  getHello(): string {
    return 'Hello World!';
  }
}
