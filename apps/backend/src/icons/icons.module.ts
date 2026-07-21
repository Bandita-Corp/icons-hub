import { Module } from '@nestjs/common';
import { FlaticonBrowserService } from '../flaticon/flaticon-browser.service';
import { IconsController } from './icons.controller';
import { IconsService } from './icons.service';

@Module({
  controllers: [IconsController],
  providers: [IconsService, FlaticonBrowserService],
  exports: [IconsService, FlaticonBrowserService],
})
export class IconsModule {}
