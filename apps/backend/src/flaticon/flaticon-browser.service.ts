import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { existsSync } from 'node:fs';
import type { Browser, Page } from 'puppeteer';

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

@Injectable()
export class FlaticonBrowserService implements OnModuleDestroy {
  private readonly logger = new Logger(FlaticonBrowserService.name);
  private browser: Browser | null = null;
  private launchPromise: Promise<Browser> | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly config: ConfigService) {}

  async onModuleDestroy() {
    await this.close();
  }

  async close() {
    if (this.browser) {
      try {
        await this.browser.close();
      } catch (err) {
        this.logger.warn(`Browser close failed: ${String(err)}`);
      }
      this.browser = null;
      this.launchPromise = null;
    }
  }

  /**
   * Fetch fully rendered HTML for a Flaticon URL (passes interstitial JS).
   * Serializes page use so we don't open many tabs at once.
   */
  async fetchHtml(url: string, options?: { waitSelector?: string }): Promise<string> {
    return this.enqueue(async () => {
      const browser = await this.getBrowser();
      const page = await browser.newPage();
      try {
        await this.preparePage(page);
        const timeout = this.navTimeoutMs();
        this.logger.log(`Puppeteer goto ${url}`);
        await page.goto(url, {
          waitUntil: 'domcontentloaded',
          timeout,
        });

        const waitSelector = options?.waitSelector ?? 'li[data-id], .icon--item';
        try {
          await page.waitForSelector(waitSelector, {
            timeout: Math.min(timeout, 25_000),
          });
        } catch {
          await new Promise((r) => setTimeout(r, 4_000));
        }

        const html = await page.content();
        if (this.looksBlocked(html)) {
          throw new Error(
            'Flaticon interstitial/challenge not cleared (blocked HTML)',
          );
        }
        return html;
      } finally {
        try {
          await page.close();
        } catch {
          // ignore
        }
      }
    });
  }

  private looksBlocked(html: string): boolean {
    if (html.length > 100_000) return false;
    return /just a moment|cf-browser-verification|challenge-platform|attention required/i.test(
      html,
    );
  }

  private async preparePage(page: Page) {
    await page.setUserAgent(DEFAULT_UA);
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
    });
    await page.setViewport({ width: 1365, height: 900 });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });
  }

  private async getBrowser(): Promise<Browser> {
    if (this.browser?.connected) return this.browser;
    if (this.launchPromise) return this.launchPromise;

    this.launchPromise = this.launch();
    try {
      this.browser = await this.launchPromise;
      return this.browser;
    } catch (err) {
      this.launchPromise = null;
      throw err;
    }
  }

  private async launch(): Promise<Browser> {
    const puppeteer = await import('puppeteer');
    const executablePath = this.resolveExecutablePath();
    const headless =
      (this.config.get<string>('PUPPETEER_HEADLESS') ?? 'true') !== 'false';

    this.logger.log(
      `Launching Chromium${executablePath ? ` (${executablePath})` : ' (bundled)'} headless=${headless}`,
    );

    return puppeteer.default.launch({
      headless,
      executablePath: executablePath || undefined,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--window-size=1365,900',
      ],
      defaultViewport: { width: 1365, height: 900 },
    });
  }

  private resolveExecutablePath(): string | undefined {
    const fromEnv = this.config.get<string>('PUPPETEER_EXECUTABLE_PATH')?.trim();
    if (fromEnv && existsSync(fromEnv)) return fromEnv;

    const candidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      `${process.env.LOCALAPPDATA}\\Google\\Chrome\\Application\\chrome.exe`,
      '/usr/bin/google-chrome',
      '/usr/bin/chromium-browser',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    ];
    return candidates.find((p) => Boolean(p) && existsSync(p));
  }

  private navTimeoutMs(): number {
    const raw = Number(this.config.get<string>('PUPPETEER_TIMEOUT_MS') ?? 60000);
    return Number.isFinite(raw) && raw > 5000 ? raw : 60000;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.then(
      () => {
        return;
      },
      () => {
        return;
      },
    );
    return run;
  }
}
