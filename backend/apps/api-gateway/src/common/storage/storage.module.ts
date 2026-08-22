import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { StorageService } from './storage.interface';
import { AzureBlobStorageService } from './azure-blob-storage.service';
import { LocalStorageService } from './local-storage.service';

const storageFactory = {
  provide: StorageService,
  useFactory: (config: ConfigService) => {
    const provider = config.get('STORAGE_PROVIDER', 'local');
    if (provider === 'azure') {
      return new AzureBlobStorageService(config);
    }
    return new LocalStorageService(config);
  },
  inject: [ConfigService],
};

@Global()
@Module({
  imports: [ConfigModule],
  providers: [storageFactory],
  exports: [StorageService],
})
export class StorageModule {}
