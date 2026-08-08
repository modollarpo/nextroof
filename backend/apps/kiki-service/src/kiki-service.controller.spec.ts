import { Test, TestingModule } from '@nestjs/testing';
import { KikiServiceController } from './kiki-service.controller';
import { KikiServiceService } from './kiki-service.service';

describe('KikiServiceController', () => {
  let kikiServiceController: KikiServiceController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [KikiServiceController],
      providers: [KikiServiceService],
    }).compile();

    kikiServiceController = app.get<KikiServiceController>(KikiServiceController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(kikiServiceController.getHello()).toBe('Hello World!');
    });
  });
});
