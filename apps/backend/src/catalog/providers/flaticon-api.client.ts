import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { CatalogException } from '../catalog.exception';
import {
  SVG_ICON_MIME,
  SvgIconItem,
  buildPageMeta,
  type SvgIconSearchResult,
} from '../catalog.types';

type FlaticonApiIcon = {
  id: number | string;
  description?: string;
  tags?: string;
  team_name?: string;
  pack_name?: string;
  images?: Record<string, string>;
};

type FlaticonSearchResponse = {
  data?: FlaticonApiIcon[];
  metadata?: {
    page?: number;
    count?: number;
    total?: number;
  };
};

@Injectable()
export class FlaticonApiClient {
  private readonly logger = new Logger(FlaticonApiClient.name);
  private readonly http: AxiosInstance;
  private token: string | null = null;
  private tokenExpiresAt = 0;

  constructor() {
    this.http = axios.create({
      baseURL: 'https://api.flaticon.com/v3',
      timeout: 20000,
      headers: { Accept: 'application/json' },
    });
  }

  isConfigured(): boolean {
    return Boolean(process.env.FLATICON_API_KEY?.trim());
  }

  async search(
    q: string,
    offset: number,
    limit: number,
  ): Promise<SvgIconSearchResult> {
    await this.ensureToken();

    // Flaticon API: page is 1-based; limit min 10 max 100.
    const apiLimit = Math.min(100, Math.max(10, limit));
    const page = Math.floor(offset / limit) + 1;
    const skip = offset % limit;

    try {
      const { data } = await this.http.get<FlaticonSearchResponse>(
        '/search/icons/priority',
        {
          params: { q, page, limit: apiLimit },
          headers: { Authorization: `Bearer ${this.token}` },
        },
      );

      const raw = data.data ?? [];
      const total = data.metadata?.total ?? raw.length;
      const sliced = (skip > 0 ? raw.slice(skip, skip + limit) : raw.slice(0, limit));
      const items = sliced.map((icon) => this.mapIcon(icon));

      return {
        items,
        page: buildPageMeta({
          offset,
          limit,
          total,
          itemCount: items.length,
        }),
      };
    } catch (error: unknown) {
      this.rethrow(error, 'Flaticon search failed');
    }
  }

  async getIconMeta(id: string): Promise<SvgIconItem | null> {
    await this.ensureToken();
    try {
      const { data } = await this.http.get<{ data?: FlaticonApiIcon }>(
        `/item/icon/${id}`,
        { headers: { Authorization: `Bearer ${this.token}` } },
      );
      if (!data.data) return null;
      return this.mapIcon(data.data);
    } catch (error: unknown) {
      const status = (error as { response?: { status?: number } }).response
        ?.status;
      if (status === 404) return null;
      this.rethrow(error, 'Flaticon icon lookup failed');
    }
  }

  /**
   * Download SVG bytes via official API.
   * Tries /item/icon/download/{id}/svg then query-format fallback.
   */
  async downloadSvg(id: string): Promise<Buffer> {
    await this.ensureToken();
    const headers = { Authorization: `Bearer ${this.token}` };

    const attempts = [
      `/item/icon/download/${id}/svg`,
      `/item/icon/download/${id}?format=svg`,
    ];

    let lastError: unknown;
    for (const path of attempts) {
      try {
        const { data, headers: resHeaders } = await this.http.get<ArrayBuffer>(
          path,
          { headers, responseType: 'arraybuffer' },
        );
        const buf = Buffer.from(data);
        const text = buf.toString('utf8');
        if (!/<svg[\s>]/i.test(text)) {
          // sometimes API returns JSON with a URL
          try {
            const json = JSON.parse(text) as { url?: string; data?: string };
            if (json.url) {
              const file = await axios.get<ArrayBuffer>(json.url, {
                responseType: 'arraybuffer',
                timeout: 20000,
              });
              return Buffer.from(file.data);
            }
            if (json.data && /<svg[\s>]/i.test(json.data)) {
              return Buffer.from(json.data, 'utf8');
            }
          } catch {
            // not JSON
          }
          throw new CatalogException(
            'UPSTREAM_ERROR',
            'Upstream did not return SVG content',
          );
        }
        const ct = String(resHeaders['content-type'] ?? '');
        if (ct && !ct.includes('svg') && !ct.includes('octet-stream') && !ct.includes('text')) {
          this.logger.warn(`Unexpected content-type from Flaticon download: ${ct}`);
        }
        return buf;
      } catch (error) {
        lastError = error;
      }
    }
    this.rethrow(lastError, 'Flaticon SVG download failed');
  }

  private mapIcon(icon: FlaticonApiIcon): SvgIconItem {
    const id = String(icon.id);
    const images = icon.images ?? {};
    const previewUrl =
      images['128'] ||
      images['256'] ||
      images['64'] ||
      images['512'] ||
      Object.values(images)[0] ||
      this.cdnPng(id, 128);

    const tags = icon.tags
      ? icon.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : null;

    const subtitleParts = [icon.pack_name, icon.team_name].filter(Boolean);

    return {
      id,
      title: icon.description?.trim() || `Icon ${id}`,
      subtitle: subtitleParts.length ? subtitleParts.join(' / ') : null,
      previewUrl,
      tags,
      mimeType: SVG_ICON_MIME,
      width: 128,
      height: 128,
    };
  }

  private cdnPng(id: string, size: number): string {
    const n = Number(id);
    const folder = Number.isFinite(n) ? Math.floor(n / 1000) : 0;
    return `https://cdn-icons-png.flaticon.com/${size}/${folder}/${id}.png`;
  }

  private async ensureToken(): Promise<void> {
    if (this.token && Date.now() < this.tokenExpiresAt - 60_000) return;

    const apiKey = process.env.FLATICON_API_KEY?.trim();
    if (!apiKey) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'FLATICON_API_KEY is not configured',
      );
    }

    try {
      const form = new URLSearchParams();
      form.set('apikey', apiKey);
      const { data } = await this.http.post<{
        token?: string;
        data?: { token?: string };
        expires?: number;
      }>('/app/authentication', form.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });

      const token = data.token ?? data.data?.token;
      if (!token) {
        throw new CatalogException(
          'UPSTREAM_ERROR',
          'Flaticon authentication returned no token',
        );
      }
      this.token = token;
      this.tokenExpiresAt = data.expires
        ? data.expires * 1000
        : Date.now() + 23 * 60 * 60 * 1000;
      this.logger.log('Flaticon API token refreshed');
    } catch (error: unknown) {
      if (error instanceof CatalogException) throw error;
      this.rethrow(error, 'Flaticon authentication failed');
    }
  }

  private rethrow(error: unknown, fallback: string): never {
    const err = error as {
      response?: { status?: number; data?: { message?: string } };
      message?: string;
    };
    const status = err.response?.status;
    const upstreamMsg = err.response?.data?.message ?? err.message ?? fallback;

    if (status === 401) {
      this.token = null;
      throw new CatalogException('UNAUTHORIZED', upstreamMsg);
    }
    if (status === 403) {
      throw new CatalogException('FORBIDDEN', upstreamMsg);
    }
    if (status === 404) {
      throw new CatalogException('NOT_FOUND', upstreamMsg);
    }
    if (status === 429) {
      throw new CatalogException('RATE_LIMITED', upstreamMsg);
    }
    this.logger.error(`${fallback}: ${upstreamMsg}`);
    throw new CatalogException('UPSTREAM_ERROR', upstreamMsg);
  }
}
