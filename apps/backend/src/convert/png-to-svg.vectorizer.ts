import { Injectable, Logger } from '@nestjs/common';
import { PNG } from 'pngjs';
import ImageTracer from 'imagetracerjs';
import { CatalogException } from '../catalog/catalog.exception';
import { SVG_ICON_MIME } from '../catalog/catalog.types';
import { CONVERT_LIMITS, type PngToSvgResult } from './convert.types';

/**
 * Local PNG → SVG vectorizer (imagetracerjs).
 * Tuned for icon-like artwork; keeps output under catalog SVG size limit.
 */
@Injectable()
export class PngToSvgVectorizer {
  private readonly logger = new Logger(PngToSvgVectorizer.name);

  vectorize(
    pngBuffer: Buffer,
    meta?: {
      sourceUrl?: string | null;
      cdnSize?: number | null;
    },
  ): PngToSvgResult {
    if (!pngBuffer?.length) {
      throw new CatalogException('UPSTREAM_ERROR', 'Empty PNG buffer');
    }
    if (pngBuffer.length > CONVERT_LIMITS.maxPngBytes) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        `PNG exceeds ${CONVERT_LIMITS.maxPngBytes} bytes`,
      );
    }

    let png: PNG;
    try {
      png = PNG.sync.read(pngBuffer);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to decode PNG';
      throw new CatalogException('UPSTREAM_ERROR', message);
    }

    // Icon-oriented preset: enough colors for flat icons, omit noise paths.
    const options = {
      // Start from "detailed" then tighten for size.
      corsenabled: false,
      ltres: 1,
      qtres: 1,
      pathomit: 8,
      rightangleenhance: true,
      colorsampling: 2,
      numberofcolors: 16,
      mincolorratio: 0,
      colorquantcycles: 3,
      layering: 0,
      strokewidth: 1,
      linefilter: false,
      scale: 1,
      roundcoords: 1,
      viewbox: true,
      desc: false,
      blurradius: 0,
      blurdelta: 20,
    };

    let svg: string;
    try {
      svg = ImageTracer.imagedataToSVG(
        { width: png.width, height: png.height, data: png.data },
        options,
      );
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'PNG→SVG tracing failed';
      this.logger.error(message);
      throw new CatalogException('UPSTREAM_ERROR', message);
    }

    if (!svg || !/<svg[\s>]/i.test(svg)) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'Vectorizer did not produce SVG',
      );
    }

    // Shrink if we blew the consumer budget (retry with fewer colors / more omit).
    let bytes = Buffer.from(svg, 'utf8');
    if (bytes.length > CONVERT_LIMITS.maxSvgBytes) {
      this.logger.warn(
        `Traced SVG ${bytes.length}B > ${CONVERT_LIMITS.maxSvgBytes}B; retrying compact preset`,
      );
      svg = ImageTracer.imagedataToSVG(
        { width: png.width, height: png.height, data: png.data },
        {
          ...options,
          numberofcolors: 8,
          pathomit: 16,
          ltres: 2,
          qtres: 2,
          roundcoords: 0,
        },
      );
      bytes = Buffer.from(svg, 'utf8');
    }

    if (bytes.length > CONVERT_LIMITS.maxSvgBytes) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        `Traced SVG exceeds ${CONVERT_LIMITS.maxSvgBytes} bytes`,
      );
    }

    return {
      svg,
      bytes,
      mimeType: SVG_ICON_MIME,
      sourceWidth: png.width,
      sourceHeight: png.height,
      cdnSize: meta?.cdnSize ?? null,
      sourceUrl: meta?.sourceUrl ?? null,
    };
  }
}
