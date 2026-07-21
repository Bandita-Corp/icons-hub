import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import { CatalogException } from '../catalog.exception';

/**
 * Optional SVG fetch via Flaticon editor endpoint + FI_REFRESH_TOKEN cookie.
 * Useful when official API key is unavailable but a browser refresh token exists.
 */
@Injectable()
export class FlaticonSvgFetcher {
  private readonly logger = new Logger(FlaticonSvgFetcher.name);
  private readonly http: AxiosInstance;
  private token = '';
  private tokenExpiresAt = 0;

  constructor() {
    this.http = axios.create({
      timeout: 20000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0',
        Accept: 'application/json,text/plain,*/*',
        Referer: 'https://www.flaticon.com/',
      },
      maxRedirects: 0,
      validateStatus: (s) => s >= 200 && s < 400,
    });
  }

  isConfigured(): boolean {
    return Boolean(process.env.FLATICON_REFRESH_TOKEN?.trim());
  }

  async fetchSvg(id: string): Promise<Buffer> {
    await this.ensureToken();
    const refresh = process.env.FLATICON_REFRESH_TOKEN!.trim();
    const types = ['standard', 'sticker', 'uicon', 'animated-icon'] as const;

    let lastError: unknown;
    for (const type of types) {
      try {
        const { data } = await this.http.get<{ url?: string | null }>(
          `https://www.flaticon.com/editor/icon/svg/${id}?type=${type}`,
          {
            headers: {
              Cookie: `FI_TOKEN=${this.token}; FI_REFRESH_TOKEN=${refresh}`,
            },
          },
        );
        if (!data?.url) continue;

        const file = await axios.get<ArrayBuffer>(data.url, {
          responseType: 'arraybuffer',
          timeout: 20000,
        });
        const buf = Buffer.from(file.data);
        if (!/<svg[\s>]/i.test(buf.toString('utf8'))) {
          throw new CatalogException(
            'UPSTREAM_ERROR',
            'Signed CDN URL did not return SVG',
          );
        }
        return buf;
      } catch (error) {
        lastError = error;
      }
    }

    const status = (lastError as { response?: { status?: number } })?.response
      ?.status;
    if (status === 429) {
      throw new CatalogException('RATE_LIMITED', 'Flaticon rate limited SVG fetch');
    }
    this.logger.warn(`SVG fetch failed for ${id}: ${String(lastError)}`);
    throw new CatalogException(
      'NOT_FOUND',
      `Could not resolve SVG for icon ${id}`,
    );
  }

  private async ensureToken(): Promise<void> {
    if (this.token && Date.now() < this.tokenExpiresAt - 60_000) return;
    const refresh = process.env.FLATICON_REFRESH_TOKEN?.trim();
    if (!refresh) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'FLATICON_REFRESH_TOKEN is not configured',
      );
    }

    const res = await axios.get('https://www.flaticon.com/', {
      timeout: 20000,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0',
        Cookie: `FI_REFRESH_TOKEN=${refresh}`,
      },
      maxRedirects: 5,
      validateStatus: () => true,
    });

    const setCookie = res.headers['set-cookie'];
    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];
    const match = cookies
      .map((c) => c.match(/^FI_TOKEN=([^;]+)/))
      .find(Boolean);

    if (!match?.[1]) {
      throw new CatalogException(
        'UPSTREAM_ERROR',
        'Failed to refresh Flaticon FI_TOKEN from FI_REFRESH_TOKEN',
      );
    }

    this.token = match[1];
    try {
      const payload = JSON.parse(
        Buffer.from(this.token.split('.')[1], 'base64url').toString('utf8'),
      ) as { exp?: number };
      this.tokenExpiresAt = (payload.exp ?? 0) * 1000;
    } catch {
      this.tokenExpiresAt = Date.now() + 60 * 60 * 1000;
    }
    this.logger.log('Flaticon FI_TOKEN refreshed via refresh cookie');
  }
}
