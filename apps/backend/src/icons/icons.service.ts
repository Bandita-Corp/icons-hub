import {
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { load } from 'cheerio';
import { PrismaService } from '../prisma/prisma.service';
import { FlaticonBrowserService } from '../flaticon/flaticon-browser.service';
import { SearchIconsDto } from './dto/search-icons.dto';
import { Icon, SearchResult } from './interfaces/icon.interface';

type $Type = ReturnType<typeof load>;

@Injectable()
export class IconsService {
  private readonly logger = new Logger(IconsService.name);
  private readonly BASE_URL = 'https://www.flaticon.com';

  constructor(
    private readonly prisma: PrismaService,
    private readonly browser: FlaticonBrowserService,
  ) {}

  async search(dto: SearchIconsDto): Promise<SearchResult> {
    const {
      word,
      page = 1,
      type = 'icon',
      style,
      color,
      order_by,
      license,
      style_id,
      author_id,
    } = dto;

    const params = new URLSearchParams();
    params.set('word', word);
    params.set('type', type);
    if (page > 1) params.set('page', String(page));
    if (style) params.set('style', style);
    if (style_id) params.set('style_id', style_id);
    if (color) params.set('color', color);
    if (order_by) params.set('order_by', order_by);
    if (license) params.set('license', license);
    if (author_id) params.set('author_id', author_id);

    const searchUrl = `${this.BASE_URL}/search?${params.toString()}`;
    this.logger.log(`Fetching via Puppeteer: ${searchUrl}`);

    try {
      const html = await this.browser.fetchHtml(searchUrl, {
        waitSelector: 'li[data-id], .icon--item, a[href*="/free-icon/"]',
      });
      const result = this.parseSearchResults(html, { word, page, type });

      await this.saveSearchHistory(word, dto, result.total).catch((err) =>
        this.logger.warn('Could not save search history:', String(err)),
      );

      return result;
    } catch (error: unknown) {
      const err = error as { message?: string };
      const message = err.message ?? String(error);
      this.logger.error(`Scraping failed: ${message}`);
      if (/429|rate.?limit/i.test(message)) {
        throw new HttpException(
          'Flaticon rate-limited this request. Please wait a moment and try again.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      if (/blocked|challenge|interstitial/i.test(message)) {
        throw new HttpException(
          'Flaticon blocked the browser session. Retry shortly.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new HttpException(
        `Failed to fetch icons: ${message}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  private parseSearchResults(
    html: string,
    meta: { word: string; page: number; type: string },
  ): SearchResult {
    const $ = load(html);
    const icons: Icon[] = [];

    const iconSelectors = [
      'li[data-id]',
      'figure[data-id]',
      '.icon--item',
      '[class*="icon-item"]',
      'figure.icon',
    ];

    let found = false;
    for (const sel of iconSelectors) {
      const elements = $(sel);
      if (elements.length > 0) {
        elements.each((_i, el) => {
          const icon = this.extractIconFromElement($, $(el));
          if (icon) icons.push(icon);
        });
        found = true;
        break;
      }
    }

    if (!found) {
      return this.parseFromScript($, meta);
    }

    const totalText = $(
      '[class*="search-results"] span, .results-count, [class*="total"]',
    )
      .first()
      .text()
      .trim();
    const totalMatch = totalText.match(/[\d,]+/);
    const total = totalMatch
      ? parseInt(totalMatch[0].replace(/,/g, ''), 10)
      : icons.length;

    const perPage = 100;

    return {
      icons,
      total,
      page: meta.page,
      perPage,
      totalPages: Math.ceil(total / perPage),
      query: meta.word,
      filters: {},
    };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private extractIconFromElement($: $Type, $el: any): Icon | null {
    try {
      const id: string =
        ($el.attr('data-id') as string | undefined) ||
        ($el.find('[data-id]').first().attr('data-id') as string | undefined) ||
        '';
      if (!id) return null;

      const title: string =
        ($el.attr('data-name') as string | undefined) ||
        ($el.attr('title') as string | undefined) ||
        ($el.find('img').attr('alt') as string | undefined) ||
        ($el.find('[title]').attr('title') as string | undefined) ||
        'Untitled icon';

      const $img = $el.find('img').first();
      const previewUrl: string =
        ($img.attr('data-src') as string | undefined) ||
        ($img.attr('src') as string | undefined) ||
        ($img.attr('data-lazy') as string | undefined) ||
        '';

      const authorEl = $el.find('[class*="author"] a, [class*="pack"] a').first();
      const author = (authorEl.text().trim() as string) || undefined;
      const authorHref = authorEl.attr('href') as string | undefined;

      const packEl = $el.find('[class*="pack"] a, [class*="family"] a').first();
      const pack = (packEl.text().trim() as string) || undefined;
      const packHref = packEl.attr('href') as string | undefined;

      const isPremium =
        ($el.hasClass('premium') as boolean) ||
        $el.find('[class*="premium"]').length > 0 ||
        ($el.attr('data-premium') as string | undefined) === '1';

      const detailLink =
        ($el.find('a[href*="/icon/"]').first().attr('href') as
          | string
          | undefined) || '';
      const slugMatch = detailLink.match(/\/icon\/([^/]+)/);
      const slug = slugMatch ? slugMatch[1] : id;

      const tags: string[] = [];
      $el.find('[class*="tag"], [class*="badge"]').each((_i: number, t: unknown) => {
        const text = ($(t).text().trim() as string);
        if (text) tags.push(text);
      });

      return {
        id,
        title: this.cleanTitle(title),
        slug,
        previewUrl: this.resolveUrl(previewUrl),
        author,
        authorUrl: authorHref ? this.resolveUrl(authorHref) : undefined,
        pack,
        packUrl: packHref ? this.resolveUrl(packHref) : undefined,
        tags,
        isPremium,
      };
    } catch {
      return null;
    }
  }

  private parseFromScript(
    $: $Type,
    meta: { word: string; page: number; type: string },
  ): SearchResult {
    const icons: Icon[] = [];

    $('script').each((_i: number, script: unknown) => {
      const content = $(script).html() || '';

      const jsonMatch = content.match(
        /window\.__(?:INITIAL_STATE|DATA)__\s*=\s*({.+?});/s,
      );
      if (jsonMatch) {
        try {
          const data = JSON.parse(jsonMatch[1]) as Record<string, unknown>;
          const extracted = this.extractFromState(data);
          icons.push(...extracted);
        } catch {
          // ignore parse errors
        }
      }
    });

    return {
      icons,
      total: icons.length,
      page: meta.page,
      perPage: 100,
      totalPages: 1,
      query: meta.word,
      filters: {},
    };
  }

  private extractFromState(state: Record<string, unknown>): Icon[] {
    const icons: Icon[] = [];
    const str = JSON.stringify(state);

    const iconPattern =
      /"id"\s*:\s*(\d+).*?"(?:title|name)"\s*:\s*"([^"]+)".*?"(?:preview_url|thumb|url)"\s*:\s*"([^"]+)"/g;
    let match;
    while ((match = iconPattern.exec(str)) !== null) {
      icons.push({
        id: match[1],
        title: match[2],
        slug: match[2].toLowerCase().replace(/\s+/g, '-'),
        previewUrl: match[3],
        isPremium: false,
      });
    }

    return icons;
  }

  async getIconById(id: string): Promise<Icon | null> {
    const candidates = [
      `${this.BASE_URL}/free-icon/${id}`,
      `${this.BASE_URL}/icon/${id}`,
      `${this.BASE_URL}/search?word=${encodeURIComponent(id)}&type=icon`,
    ];

    for (const url of candidates.slice(0, 2)) {
      try {
        const html = await this.browser.fetchHtml(url, {
          waitSelector: 'h1, img[src*="cdn-icons"], [class*="icon"]',
        });
        const parsed = this.parseIconDetail(html, id);
        if (parsed.previewUrl || parsed.title !== 'Icon') return parsed;
      } catch (err) {
        this.logger.warn(`getIconById failed for ${url}: ${String(err)}`);
      }
    }
    return null;
  }

  private parseIconDetail(html: string, id: string): Icon {
    const $ = load(html);

    const title =
      $('h1').first().text().trim() ||
      $('[class*="icon-name"]').text().trim() ||
      'Icon';

    const previewUrl =
      ($('img[class*="icon"]').first().attr('src') as string | undefined) ||
      ($('[class*="preview"] img').attr('src') as string | undefined) ||
      '';

    const author = $('[class*="author"] a').first().text().trim() || undefined;
    const pack = $('[class*="pack"] a').first().text().trim() || undefined;
    const isPremium = $('[class*="premium"]').length > 0;

    const tags: string[] = [];
    $('[class*="tag"] a').each((_i: number, el: unknown) => {
      tags.push($(el).text().trim());
    });

    return {
      id,
      title,
      slug: id,
      previewUrl: this.resolveUrl(previewUrl),
      author,
      pack,
      tags,
      isPremium,
    };
  }

  private resolveUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('//')) return `https:${url}`;
    if (url.startsWith('/')) return `${this.BASE_URL}${url}`;
    return url;
  }

  private cleanTitle(title: string): string {
    return title
      .replace(/\s+icon$/i, '')
      .replace(/[-_]/g, ' ')
      .trim();
  }

  private async saveSearchHistory(
    query: string,
    filters: SearchIconsDto,
    results: number,
  ) {
    const { word: _w, ...rest } = filters;
    await this.prisma.searchHistory.create({
      data: {
        query,
        filters: JSON.stringify(rest),
        results,
      },
    });
  }

  async getSearchHistory() {
    return this.prisma.searchHistory.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async saveIcon(icon: Icon) {
    return this.prisma.savedIcon.upsert({
      where: { flatIconId: icon.id },
      create: {
        flatIconId: icon.id,
        title: icon.title,
        previewUrl: icon.previewUrl,
        downloadUrl: icon.downloadUrl,
        tags: JSON.stringify(icon.tags || []),
        author: icon.author,
        pack: icon.pack,
        isPremium: icon.isPremium,
      },
      update: {
        title: icon.title,
        previewUrl: icon.previewUrl,
      },
    });
  }

  async getSavedIcons() {
    const saved = await this.prisma.savedIcon.findMany({
      orderBy: { savedAt: 'desc' },
    });
    return saved.map((s) => ({
      ...s,
      tags: JSON.parse(s.tags) as string[],
    }));
  }
}
