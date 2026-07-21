import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { CatalogException } from '../catalog/catalog.exception';
import {
  CONVERT_LIMITS,
  flaticonCdnPngUrl,
  parseCdnSizesFromEnv,
} from './convert.types';

export type FetchedPng = {
  buffer: Buffer;
  url: string;
  cdnSize: number | null;
};

@Injectable()
export class FlaticonPngFetcher {
  private readonly logger = new Logger(FlaticonPngFetcher.name);

  constructor(private readonly config: ConfigService) {}

  /** Prefer highest CDN size allowed by PNG_TO_SVG_CDN_SIZES / PNG_TO_SVG_MAX_SIZE. */
  preferredSizes(): number[] {
    return parseCdnSizesFromEnv(
      this.config.get<string>('PNG_TO_SVG_CDN_SIZES'),
    );
  }

  isEnabled(): boolean {
    const raw = (this.config.get<string>('PNG_TO_SVG_ENABLED') ?? 'true')
      .trim()
      .toLowerCase();
    return raw !== '0' && raw !== 'false' && raw !== 'off';
  }

  /**
   * Fetch best-available Flaticon PNG for an icon id (tries 512 → …).
   */
  async fetchBestForIcon(id: string): Promise<FetchedPng> {
    const sizes = this.preferredSizes();
    let lastError: unknown;

    for (const size of sizes) {
      const url = flaticonCdnPngUrl(id, size);
      try {
        const buffer = await this.fetchUrl(url);
        this.logger.log(`Fetched Flaticon PNG id=${id} size=${size}`);
        return { buffer, url, cdnSize: size };
      } catch (error) {
        lastError = error;
        this.logger.debug(`CDN ${size}px miss for ${id}: ${String(error)}`);
      }
    }

    const message =
      lastError instanceof CatalogException
        ? String((lastError.getResponse() as { message?: string })?.message ?? lastError)
        : `No Flaticon PNG found for icon ${id}`;
    throw new CatalogException('NOT_FOUND', message);
  }

  /**
   * Fetch PNG from an arbitrary URL (previewUrl or CDN).
   * If URL looks like a smaller Flaticon CDN asset, upgrade to preferred sizes first.
   */
  async fetchFromUrlOrUpgrade(url: string, iconId?: string): Promise<FetchedPng> {
    const upgraded = this.tryUpgradeFlaticonUrl(url, iconId);
    if (upgraded) {
      try {
        return await this.fetchBestForIcon(upgraded);
      } catch {
        // fall through to original URL
      }
    }

    const buffer = await this.fetchUrl(url);
    const sizeMatch = url.match(/cdn-icons-png\.flaticon\.com\/(\d+)\//i);
    return {
      buffer,
      url,
      cdnSize: sizeMatch ? Number(sizeMatch[1]) : null,
    };
  }

  private tryUpgradeFlaticonUrl(url: string, iconId?: string): string | null {
    const fromUrl = url.match(
      /cdn-icons-png\.flaticon\.com\/\d+\/\d+\/(\d+)\.png/i,
    );
    if (fromUrl?.[1]) return fromUrl[1];
    if (iconId && /^\d+$/.test(iconId)) return iconId;
    return null;
  }

  private async fetchUrl(url: string): Promise<Buffer> {
    try {
      const { data, status, headers } = await axios.get<ArrayBuffer>(url, {
        responseType: 'arraybuffer',
        timeout: 20_000,
        maxContentLength: CONVERT_LIMITS.maxPngBytes,
        validateStatus: () => true,
        headers: {
          Accept: 'image/png,image/*;q=0.8,*/*;q=0.5',
          'User-Agent':
            'Mozilla/5.0 (compatible; IconsHub/1.0; +local-dev)',
          Referer: 'https://www.flaticon.com/',
        },
      });

      if (status === 404) {
        throw new CatalogException('NOT_FOUND', `PNG not found: ${url}`);
      }
      if (status < 200 || status >= 300) {
        throw new CatalogException(
          'UPSTREAM_ERROR',
          `PNG fetch failed (${status}) for ${url}`,
        );
      }

      const buffer = Buffer.from(data);
      if (buffer.length > CONVERT_LIMITS.maxPngBytes) {
        throw new CatalogException(
          'UPSTREAM_ERROR',
          `PNG exceeds ${CONVERT_LIMITS.maxPngBytes} bytes`,
        );
      }

      const ct = String(headers['content-type'] ?? '');
      const isPng =
        ct.includes('png') ||
        buffer.slice(0, 8).equals(
          Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        );
      if (!isPng) {
        throw new CatalogException(
          'UPSTREAM_ERROR',
          `URL did not return PNG (content-type=${ct || 'unknown'})`,
        );
      }

      return buffer;
    } catch (error: unknown) {
      if (error instanceof CatalogException) throw error;
      const message =
        error instanceof Error ? error.message : 'PNG fetch failed';
      throw new CatalogException('UPSTREAM_ERROR', message);
    }
  }
}
