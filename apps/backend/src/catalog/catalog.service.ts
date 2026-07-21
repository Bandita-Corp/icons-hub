import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogException } from './catalog.exception';
import {
  CATALOG_LIMITS,
  SVG_ICON_MIME,
  SvgIconDownloadResult,
  SvgIconItem,
  SvgIconSearchResult,
  suggestedSvgFileName,
} from './catalog.types';
import { CacheListDto } from './dto/cache-list.dto';
import { CatalogSearchDto } from './dto/catalog-search.dto';
import { FlaticonApiClient } from './providers/flaticon-api.client';
import { FlaticonSvgFetcher } from './providers/flaticon-svg.fetcher';
import { MockCatalogProvider } from './providers/mock.provider';
import { IconsService } from '../icons/icons.service';
import { ConvertService } from '../convert/convert.service';

export type CachedIconListItem = SvgIconItem & {
  hasSvg: boolean;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type CachedPageListItem = {
  id: string;
  query: string;
  offset: number;
  limit: number;
  total: number;
  hasMore: boolean;
  itemCount: number;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type CachedPageDetail = CachedPageListItem & {
  items: CachedIconListItem[];
  page: SvgIconSearchResult['page'];
};

export type CacheStats = {
  icons: number;
  iconsWithSvg: number;
  pages: number;
  distinctQueries: number;
};

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);
  private readonly mock = new MockCatalogProvider();

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly flaticonApi: FlaticonApiClient,
    private readonly svgFetcher: FlaticonSvgFetcher,
    private readonly iconsService: IconsService,
    private readonly convert: ConvertService,
  ) {}

  private providerMode(): 'mock' | 'flaticon' | 'scrape' {
    const explicit = (this.config.get<string>('CATALOG_PROVIDER') ?? '')
      .trim()
      .toLowerCase();
    if (explicit === 'mock' || explicit === 'flaticon' || explicit === 'scrape') {
      return explicit;
    }
    if (this.flaticonApi.isConfigured()) return 'flaticon';
    // Prefer Puppeteer scrape over mock when no API key is set.
    return 'scrape';
  }

  async search(dto: CatalogSearchDto): Promise<SvgIconSearchResult> {
    const q = (dto.q ?? '').trim();
    if (!q || q.length < CATALOG_LIMITS.minQueryLength) {
      throw new CatalogException(
        'EMPTY_QUERY',
        'Query parameter q is required and must be non-empty',
      );
    }
    if (q.length > CATALOG_LIMITS.maxQueryLength) {
      throw new CatalogException(
        'QUERY_TOO_LONG',
        `Query too long (max ${CATALOG_LIMITS.maxQueryLength})`,
      );
    }

    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? CATALOG_LIMITS.defaultLimit;

    if (!Number.isInteger(offset) || offset < 0) {
      throw new CatalogException(
        'INVALID_PAGINATION',
        'offset must be an integer >= 0',
      );
    }
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > CATALOG_LIMITS.maxLimit
    ) {
      throw new CatalogException(
        'INVALID_PAGINATION',
        `limit must be between 1 and ${CATALOG_LIMITS.maxLimit}`,
      );
    }

    const normalizedQuery = q.toLowerCase();
    const cachedPage = await this.readCachedSearchPage(
      normalizedQuery,
      offset,
      limit,
    );
    if (cachedPage) {
      this.logger.log(
        `Catalog search q="${q}" offset=${offset} limit=${limit} via cache`,
      );
      return cachedPage;
    }

    const mode = this.providerMode();
    this.logger.log(`Catalog search q="${q}" offset=${offset} limit=${limit} via ${mode}`);

    let result: SvgIconSearchResult;
    if (mode === 'mock') {
      result = this.mock.search(q, offset, limit);
    } else if (mode === 'flaticon') {
      result = await this.flaticonApi.search(q, offset, limit);
    } else {
      result = await this.searchViaScrape(q, offset, limit);
    }

    await this.cacheItems(result.items).catch((err) =>
      this.logger.warn(`Icon cache write failed: ${String(err)}`),
    );
    await this.cacheSearchPage(normalizedQuery, result, mode).catch((err) =>
      this.logger.warn(`Search page cache write failed: ${String(err)}`),
    );

    return result;
  }

  async listCachedPages(dto: CacheListDto): Promise<{
    items: CachedPageListItem[];
    page: { offset: number; limit: number; total: number; hasMore: boolean };
  }> {
    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? 24;
    const q = (dto.q ?? '').trim().toLowerCase();

    const where: Prisma.CachedSearchPageWhereInput = q
      ? { query: { contains: q } }
      : {};

    const [total, rows] = await Promise.all([
      this.prisma.cachedSearchPage.count({ where }),
      this.prisma.cachedSearchPage.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: offset,
        take: limit,
      }),
    ]);

    const items = rows.map((row) => this.toCachedPageListItem(row));
    return {
      items,
      page: {
        offset,
        limit,
        total,
        hasMore: offset + items.length < total,
      },
    };
  }

  async getCachedPage(id: string): Promise<CachedPageDetail> {
    const row = await this.prisma.cachedSearchPage.findUnique({ where: { id } });
    if (!row) {
      throw new CatalogException('NOT_FOUND', `Cached page not found: ${id}`);
    }

    const itemIds = this.parseItemIds(row.itemIds);
    const icons = await this.prisma.iconCache.findMany({
      where: { id: { in: itemIds } },
    });
    const byId = new Map(icons.map((icon) => [icon.id, icon]));
    const items = itemIds
      .map((iconId) => byId.get(iconId))
      .filter((icon): icon is NonNullable<typeof icon> => !!icon)
      .map((icon) => this.toCachedIconListItem(icon));

    const listItem = this.toCachedPageListItem(row);
    return {
      ...listItem,
      items,
      page: {
        offset: row.offset,
        limit: row.limit,
        total: row.total,
        hasMore: row.hasMore,
      },
    };
  }

  async listCachedIcons(dto: CacheListDto): Promise<{
    items: CachedIconListItem[];
    page: { offset: number; limit: number; total: number; hasMore: boolean };
  }> {
    const offset = dto.offset ?? 0;
    const limit = dto.limit ?? 24;
    const q = (dto.q ?? '').trim().toLowerCase();

    const where: Prisma.IconCacheWhereInput = q
      ? {
          OR: [
            { title: { contains: q } },
            { subtitle: { contains: q } },
            { id: { contains: q } },
          ],
        }
      : {};

    const [total, rows] = await Promise.all([
      this.prisma.iconCache.count({ where }),
      this.prisma.iconCache.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: offset,
        take: limit,
      }),
    ]);

    const items = rows.map((row) => this.toCachedIconListItem(row));
    return {
      items,
      page: {
        offset,
        limit,
        total,
        hasMore: offset + items.length < total,
      },
    };
  }

  async getCacheStats(): Promise<CacheStats> {
    const [icons, iconsWithSvg, pages, distinctQueries] = await Promise.all([
      this.prisma.iconCache.count(),
      this.prisma.iconCache.count({
        where: { svgContent: { not: null } },
      }),
      this.prisma.cachedSearchPage.count(),
      this.prisma.cachedSearchPage
        .groupBy({ by: ['query'] })
        .then((groups) => groups.length),
    ]);

    return { icons, iconsWithSvg, pages, distinctQueries };
  }

  async resolveDownload(
    id: string,
    publicBaseUrl: string,
  ): Promise<SvgIconDownloadResult> {
    const icon = await this.resolveIconMeta(id);
    if (!icon) {
      throw new CatalogException('NOT_FOUND', `Icon not found: ${id}`);
    }

    // Warm SVG cache so the file endpoint can serve immediately.
    try {
      await this.getSvgBytes(id);
    } catch (error) {
      if (error instanceof CatalogException && error.getStatus() === 404) {
        throw error;
      }
      // Still return downloadUrl — file endpoint will retry / error on GET.
      this.logger.warn(`SVG pre-fetch failed for ${id}: ${String(error)}`);
    }

    const base = publicBaseUrl.replace(/\/$/, '');
    return {
      id: icon.id,
      title: icon.title,
      fileName: suggestedSvgFileName(icon.title, icon.id),
      mimeType: SVG_ICON_MIME,
      downloadUrl: `${base}/api/v1/icons/${encodeURIComponent(id)}/file`,
    };
  }

  async getSvgBytes(id: string): Promise<{ bytes: Buffer; title: string; fileName: string }> {
    const cached = await this.prisma.iconCache.findUnique({ where: { id } });
    if (cached?.svgContent) {
      const bytes = Buffer.from(cached.svgContent, 'utf8');
      this.assertSvgSize(bytes);
      return {
        bytes,
        title: cached.title,
        fileName: suggestedSvgFileName(cached.title, id),
      };
    }

    const mode = this.providerMode();
    let bytes: Buffer | null = null;

    if (mode === 'mock' || id.startsWith('mock_')) {
      const svg = this.mock.getSvg(id);
      if (!svg) {
        throw new CatalogException('NOT_FOUND', `Icon not found: ${id}`);
      }
      bytes = Buffer.from(svg, 'utf8');
    } else if (this.flaticonApi.isConfigured()) {
      try {
        bytes = await this.flaticonApi.downloadSvg(id);
      } catch (error) {
        if (this.svgFetcher.isConfigured()) {
          this.logger.warn(`API SVG failed, trying refresh-token fetcher: ${String(error)}`);
          bytes = await this.svgFetcher.fetchSvg(id);
        } else {
          bytes = await this.svgFromPngFallback(id, cached?.previewUrl, error);
        }
      }
    } else if (this.svgFetcher.isConfigured()) {
      try {
        bytes = await this.svgFetcher.fetchSvg(id);
      } catch (error) {
        bytes = await this.svgFromPngFallback(id, cached?.previewUrl, error);
      }
    } else {
      bytes = await this.svgFromPngFallback(
        id,
        cached?.previewUrl,
        new CatalogException(
          'UPSTREAM_ERROR',
          'No native SVG provider; using PNG→SVG',
        ),
      );
    }

    this.assertSvgSize(bytes);
    const text = bytes.toString('utf8');
    if (!/<svg[\s>]/i.test(text)) {
      throw new CatalogException('UPSTREAM_ERROR', 'Resolved file is not an SVG');
    }

    const title =
      cached?.title ||
      this.mock.getById(id)?.title ||
      `Icon ${id}`;

    await this.prisma.iconCache.upsert({
      where: { id },
      create: {
        id,
        title,
        previewUrl: cached?.previewUrl ?? '',
        tags: cached?.tags ?? '[]',
        svgContent: text,
        mimeType: SVG_ICON_MIME,
      },
      update: { svgContent: text, title },
    });

    return {
      bytes,
      title,
      fileName: suggestedSvgFileName(title, id),
    };
  }

  private async resolveIconMeta(id: string): Promise<SvgIconItem | null> {
    if (id.startsWith('mock_') || this.providerMode() === 'mock') {
      const mock = this.mock.getById(id);
      if (mock) {
        const { svg: _s, ...item } = mock;
        return {
          ...item,
          previewUrl: item.previewUrl || `data:image/svg+xml;utf8,${encodeURIComponent(mock.svg)}`,
        };
      }
      if (this.providerMode() === 'mock') return null;
    }

    const cached = await this.prisma.iconCache.findUnique({ where: { id } });
    if (cached) {
      return {
        id: cached.id,
        title: cached.title,
        subtitle: cached.subtitle,
        previewUrl: cached.previewUrl,
        tags: JSON.parse(cached.tags) as string[],
        mimeType: SVG_ICON_MIME,
        width: cached.width,
        height: cached.height,
      };
    }

    if (this.flaticonApi.isConfigured()) {
      return this.flaticonApi.getIconMeta(id);
    }

    // Last resort: try UI scraper detail page
    const scraped = await this.iconsService.getIconById(id);
    if (!scraped) return null;
    return {
      id: scraped.id,
      title: scraped.title,
      subtitle: [scraped.pack, scraped.author].filter(Boolean).join(' / ') || null,
      previewUrl: scraped.previewUrl,
      tags: scraped.tags ?? null,
      mimeType: SVG_ICON_MIME,
      width: null as number | null,
      height: null as number | null,
    };
  }

  private async searchViaScrape(
    q: string,
    offset: number,
    limit: number,
  ): Promise<SvgIconSearchResult> {
    // Flaticon HTML pages are ~100 icons; map offset pagination onto page numbers.
    const perPage = 100;
    const page = Math.floor(offset / perPage) + 1;
    const pageOffset = offset % perPage;

    let scraped;
    try {
      scraped = await this.iconsService.search({
        word: q,
        page,
        type: 'icon' as never,
      });
    } catch (error: unknown) {
      const status = (error as { status?: number; getStatus?: () => number })
        .getStatus?.() ?? (error as { status?: number }).status;
      const message =
        (error as { message?: string }).message ??
        'Flaticon scrape failed';
      if (status === 429) {
        throw new CatalogException('RATE_LIMITED', message);
      }
      throw new CatalogException('UPSTREAM_ERROR', message);
    }

    const sliced = scraped.icons.slice(pageOffset, pageOffset + limit);
    const items: SvgIconItem[] = sliced.map((icon) => ({
      id: icon.id,
      title: icon.title,
      subtitle: [icon.pack, icon.author].filter(Boolean).join(' / ') || null,
      previewUrl: icon.previewUrl,
      tags: icon.tags ?? null,
      mimeType: SVG_ICON_MIME,
      width: null as number | null,
      height: null as number | null,
    }));

    return {
      items,
      page: {
        offset,
        limit,
        total: scraped.total,
        hasMore: offset + items.length < scraped.total,
      },
    };
  }

  private async cacheItems(items: SvgIconItem[]): Promise<void> {
    for (const item of items) {
      await this.prisma.iconCache.upsert({
        where: { id: item.id },
        create: {
          id: item.id,
          title: item.title,
          subtitle: item.subtitle ?? null,
          previewUrl: item.previewUrl,
          tags: JSON.stringify(item.tags ?? []),
          mimeType: item.mimeType,
          width: item.width ?? null,
          height: item.height ?? null,
        },
        update: {
          title: item.title,
          subtitle: item.subtitle ?? null,
          previewUrl: item.previewUrl,
          tags: JSON.stringify(item.tags ?? []),
          width: item.width ?? null,
          height: item.height ?? null,
        },
      });
    }
  }

  private async cacheSearchPage(
    query: string,
    result: SvgIconSearchResult,
    source: string,
  ): Promise<void> {
    const itemIds = JSON.stringify(result.items.map((item) => item.id));
    await this.prisma.cachedSearchPage.upsert({
      where: {
        query_offset_limit: {
          query,
          offset: result.page.offset,
          limit: result.page.limit,
        },
      },
      create: {
        query,
        offset: result.page.offset,
        limit: result.page.limit,
        total: result.page.total,
        hasMore: result.page.hasMore,
        itemIds,
        source,
      },
      update: {
        total: result.page.total,
        hasMore: result.page.hasMore,
        itemIds,
        source,
      },
    });
  }

  private async readCachedSearchPage(
    query: string,
    offset: number,
    limit: number,
  ): Promise<SvgIconSearchResult | null> {
    const row = await this.prisma.cachedSearchPage.findUnique({
      where: {
        query_offset_limit: { query, offset, limit },
      },
    });
    if (!row) return null;

    const itemIds = this.parseItemIds(row.itemIds);
    if (itemIds.length === 0) {
      return {
        items: [],
        page: {
          offset: row.offset,
          limit: row.limit,
          total: row.total,
          hasMore: row.hasMore,
        },
      };
    }

    const icons = await this.prisma.iconCache.findMany({
      where: { id: { in: itemIds } },
    });
    const byId = new Map(icons.map((icon) => [icon.id, icon]));

    // Incomplete page cache — treat as miss so upstream can refill.
    if (icons.length < itemIds.length) return null;

    const items: SvgIconItem[] = itemIds.map((id) => {
      const icon = byId.get(id)!;
      return {
        id: icon.id,
        title: icon.title,
        subtitle: icon.subtitle,
        previewUrl: icon.previewUrl,
        tags: JSON.parse(icon.tags) as string[],
        mimeType: SVG_ICON_MIME,
        width: icon.width,
        height: icon.height,
      };
    });

    return {
      items,
      page: {
        offset: row.offset,
        limit: row.limit,
        total: row.total,
        hasMore: row.hasMore,
      },
    };
  }

  private parseItemIds(raw: string): string[] {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((id): id is string => typeof id === 'string');
    } catch {
      return [];
    }
  }

  private toCachedPageListItem(row: {
    id: string;
    query: string;
    offset: number;
    limit: number;
    total: number;
    hasMore: boolean;
    itemIds: string;
    source: string;
    createdAt: Date;
    updatedAt: Date;
  }): CachedPageListItem {
    return {
      id: row.id,
      query: row.query,
      offset: row.offset,
      limit: row.limit,
      total: row.total,
      hasMore: row.hasMore,
      itemCount: this.parseItemIds(row.itemIds).length,
      source: row.source,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toCachedIconListItem(row: {
    id: string;
    title: string;
    subtitle: string | null;
    previewUrl: string;
    tags: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    svgContent: string | null;
    source: string;
    createdAt: Date;
    updatedAt: Date;
  }): CachedIconListItem {
    return {
      id: row.id,
      title: row.title,
      subtitle: row.subtitle,
      previewUrl: row.previewUrl,
      tags: JSON.parse(row.tags) as string[],
      mimeType: SVG_ICON_MIME,
      width: row.width,
      height: row.height,
      hasSvg: !!row.svgContent,
      source: row.source,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async svgFromPngFallback(
    id: string,
    previewUrl: string | null | undefined,
    priorError: unknown,
  ): Promise<Buffer> {
    if (!this.convert.isPngToSvgEnabled()) {
      if (priorError instanceof CatalogException) throw priorError;
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'No SVG provider configured. Set FLATICON_API_KEY, FLATICON_REFRESH_TOKEN, CATALOG_PROVIDER=mock, or enable PNG_TO_SVG_ENABLED',
      );
    }

    this.logger.warn(
      `Native SVG unavailable for ${id}; falling back to PNG→SVG: ${String(priorError)}`,
    );

    try {
      if (previewUrl?.trim()) {
        const traced = await this.convert.fromPngUrl(previewUrl, id);
        return traced.bytes;
      }
      const traced = await this.convert.fromFlaticonIconId(id);
      return traced.bytes;
    } catch (error) {
      if (error instanceof CatalogException) throw error;
      throw new CatalogException(
        'UPSTREAM_ERROR',
        `PNG→SVG fallback failed: ${String(error)}`,
      );
    }
  }

  private assertSvgSize(bytes: Buffer) {
    if (bytes.length <= 0) {
      throw new CatalogException('UPSTREAM_ERROR', 'Empty SVG');
    }
    if (bytes.length > CATALOG_LIMITS.maxSvgBytes) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        `SVG exceeds ${CATALOG_LIMITS.maxSvgBytes} bytes`,
      );
    }
  }
}
