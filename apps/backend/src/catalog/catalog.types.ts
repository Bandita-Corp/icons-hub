export const SVG_ICON_MIME = 'image/svg+xml' as const;

export const CATALOG_LIMITS = {
  defaultLimit: 24,
  maxLimit: 48,
  minQueryLength: 1,
  maxQueryLength: 64,
  maxSvgBytes: 256 * 1024,
} as const;

export type SvgIconItem = {
  id: string;
  title: string;
  subtitle?: string | null;
  previewUrl: string;
  tags?: string[] | null;
  mimeType: typeof SVG_ICON_MIME;
  width?: number | null;
  height?: number | null;
};

export type OffsetPaginationMeta = {
  offset: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

export type SvgIconSearchResult = {
  items: SvgIconItem[];
  page: OffsetPaginationMeta;
};

export type SvgIconDownloadResult = {
  id: string;
  title: string;
  fileName: string;
  mimeType: typeof SVG_ICON_MIME;
  downloadUrl: string;
};

export type CatalogErrorCode =
  | 'EMPTY_QUERY'
  | 'QUERY_TOO_LONG'
  | 'INVALID_PAGINATION'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'UPSTREAM_ERROR';

export type CatalogErrorBody = {
  message: string;
  code?: CatalogErrorCode;
};

export function suggestedSvgFileName(title: string, id: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9а-яё_-]+/gi, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const safe = base || id.replace(/[^a-z0-9_-]+/gi, '-') || 'icon';
  return safe.endsWith('.svg') ? safe : `${safe}.svg`;
}

export function buildPageMeta(params: {
  offset: number;
  limit: number;
  total: number;
  itemCount: number;
}): OffsetPaginationMeta {
  const total = Math.max(0, params.total);
  return {
    offset: params.offset,
    limit: params.limit,
    total,
    hasMore: params.offset + params.itemCount < total,
  };
}
