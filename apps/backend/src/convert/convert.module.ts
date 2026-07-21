import { Module } from '@nestjs/common';
import { ConvertController } from './convert.controller';
import { ConvertService } from './convert.service';
import { FlaticonPngFetcher } from './flaticon-png.fetcher';
import { PngToSvgVectorizer } from './png-to-svg.vectorizer';

@Module({
  controllers: [ConvertController],
  providers: [ConvertService, FlaticonPngFetcher, PngToSvgVectorizer],
  exports: [ConvertService],
})
export class ConvertModule {}
