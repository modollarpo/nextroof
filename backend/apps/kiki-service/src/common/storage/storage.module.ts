import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { StorageService } from './storage.interface';
import { AzureBlobStorageService } from './azure-blob-storage.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    AzureBlobStorageService,
    { provide: StorageService, useExisting: AzureBlobStorageService },
  ],
  exports: [StorageService],
})
export class StorageModule {}
