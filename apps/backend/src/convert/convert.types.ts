import { SVG_ICON_MIME } from '../catalog/catalog.types';

/** Flaticon CDN PNG sizes, highest first — best available without paid APIs. */
export const FLATICON_PNG_CDN_SIZES = [512, 256, 128, 64] as const;

export const CONVERT_LIMITS = {
  /** Max PNG upload / fetch payload */
  maxPngBytes: 4 * 1024 * 1024,
  /** Keep traced SVG within catalog consumer limit */
  maxSvgBytes: 256 * 1024,
  /** Default CDN size preference when env unset */
  defaultMaxCdnSize: 512,
} as const;

export const PNG_MIME = 'image/png' as const;

export type PngToSvgResult = {
  svg: string;
  bytes: Buffer;
  mimeType: typeof SVG_ICON_MIME;
  /** Source PNG pixel size when known (CDN size or decoded width) */
  sourceWidth: number | null;
  sourceHeight: number | null;
  /** CDN size used when fetched from Flaticon, else null */
  cdnSize: number | null;
  sourceUrl: string | null;
};

export type ConvertErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'UPSTREAM_ERROR'
  | 'CONVERSION_FAILED'
  | 'PAYLOAD_TOO_LARGE';

export function flaticonCdnPngUrl(id: string, size: number): string {
  const n = Number(id);
  const folder = Number.isFinite(n) ? Math.floor(n / 1000) : 0;
  return `https://cdn-icons-png.flaticon.com/${size}/${folder}/${id}.png`;
}

export function parseCdnSizesFromEnv(raw: string | undefined): number[] {
  const fallback = [...FLATICON_PNG_CDN_SIZES];
  if (!raw?.trim()) return fallback;

  const parsed = raw
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);

  if (!parsed.length) return fallback;

  const maxSize = Number(
    process.env.PNG_TO_SVG_MAX_SIZE ?? CONVERT_LIMITS.defaultMaxCdnSize,
  );
  const capped = Number.isFinite(maxSize)
    ? parsed.filter((n) => n <= maxSize)
    : parsed;

  const unique = [...new Set(capped.length ? capped : parsed)];
  return unique.sort((a, b) => b - a);
}
