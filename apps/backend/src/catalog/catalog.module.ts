import { Module } from '@nestjs/common';
import { IconsModule } from '../icons/icons.module';
import { ConvertModule } from '../convert/convert.module';
import { CacheController } from './cache.controller';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { FlaticonApiClient } from './providers/flaticon-api.client';
import { FlaticonSvgFetcher } from './providers/flaticon-svg.fetcher';

@Module({
  imports: [IconsModule, ConvertModule],
  controllers: [CatalogController, CacheController],
  providers: [CatalogService, FlaticonApiClient, FlaticonSvgFetcher],
  exports: [CatalogService],
})
export class CatalogModule {}
