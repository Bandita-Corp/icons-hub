import { Injectable, Logger } from '@nestjs/common';
import { CatalogException } from '../catalog/catalog.exception';
import { FlaticonPngFetcher } from './flaticon-png.fetcher';
import { PngToSvgVectorizer } from './png-to-svg.vectorizer';
import type { PngToSvgResult } from './convert.types';

@Injectable()
export class ConvertService {
  private readonly logger = new Logger(ConvertService.name);

  constructor(
    private readonly pngFetcher: FlaticonPngFetcher,
    private readonly vectorizer: PngToSvgVectorizer,
  ) {}

  isPngToSvgEnabled(): boolean {
    return this.pngFetcher.isEnabled();
  }

  /** Convert raw PNG bytes to SVG. */
  fromPngBuffer(pngBuffer: Buffer): PngToSvgResult {
    return this.vectorizer.vectorize(pngBuffer);
  }

  /** Fetch PNG from URL (upgrading Flaticon CDN size when possible) and vectorize. */
  async fromPngUrl(url: string, iconId?: string): Promise<PngToSvgResult> {
    if (!url?.trim()) {
      throw new CatalogException('UPSTREAM_ERROR', 'PNG URL is required');
    }
    const fetched = await this.pngFetcher.fetchFromUrlOrUpgrade(
      url.trim(),
      iconId,
    );
    return this.vectorizer.vectorize(fetched.buffer, {
      sourceUrl: fetched.url,
      cdnSize: fetched.cdnSize,
    });
  }

  /**
   * Best-resolution Flaticon CDN PNG → SVG for an icon id.
   * Uses PNG_TO_SVG_MAX_SIZE / PNG_TO_SVG_CDN_SIZES (default peak 512).
   */
  async fromFlaticonIconId(id: string): Promise<PngToSvgResult> {
    if (!id?.trim()) {
      throw new CatalogException('NOT_FOUND', 'Icon id is required');
    }
    const fetched = await this.pngFetcher.fetchBestForIcon(id.trim());
    this.logger.log(
      `PNG→SVG for ${id} via CDN ${fetched.cdnSize ?? '?'}px (${fetched.buffer.length}B)`,
    );
    return this.vectorizer.vectorize(fetched.buffer, {
      sourceUrl: fetched.url,
      cdnSize: fetched.cdnSize,
    });
  }
}
