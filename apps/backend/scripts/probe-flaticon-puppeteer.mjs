/**
 * Probe: can Puppeteer load Flaticon search like a real browser?
 *
 *   node apps/backend/scripts/probe-flaticon-puppeteer.mjs
 */
import puppeteer from 'puppeteer';
import fs from 'node:fs';
import path from 'node:path';

const SEARCH_URL = 'https://www.flaticon.com/search?word=tomato&type=icon';
const OUT_DIR = path.join(process.cwd(), 'tmp-puppeteer-probe');

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  console.log('Launching Chromium...');

  const systemChrome =
    process.env.PUPPETEER_EXECUTABLE_PATH ||
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

  const launchOpts = {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1365,900',
    ],
    defaultViewport: { width: 1365, height: 900 },
  };

  // Prefer system Chrome when bundled Chromium is missing/incomplete.
  if (fs.existsSync(systemChrome)) {
    launchOpts.executablePath = systemChrome;
    console.log('Using system Chrome:', systemChrome);
  }

  const browser = await puppeteer.launch(launchOpts);

  const page = await browser.newPage();
  await page.setUserAgent(
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  );
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'en-US,en;q=0.9',
  });

  await page.evaluateOnNewDocument(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
  });

  const responses = [];
  page.on('response', (res) => {
    const url = res.url();
    if (
      url.includes('flaticon.com') ||
      url.includes('cloudflare') ||
      url.includes('cf-')
    ) {
      responses.push({ url: url.slice(0, 160), status: res.status() });
    }
  });

  console.log('Navigating:', SEARCH_URL);
  const started = Date.now();
  let navError = null;
  try {
    await page.goto(SEARCH_URL, {
      waitUntil: 'networkidle2',
      timeout: 60000,
    });
  } catch (e) {
    navError = e instanceof Error ? e.message : String(e);
    console.warn('goto warning:', navError);
  }

  await new Promise((r) => setTimeout(r, 5000));

  const title = await page.title();
  const finalUrl = page.url();
  const html = await page.content();
  const bodyText = await page.evaluate(
    () => document.body?.innerText?.slice(0, 1500) ?? '',
  );

  const iconCounts = await page.evaluate(() => {
    const sels = [
      'li[data-id]',
      'figure[data-id]',
      '.icon--item',
      '[class*="icon-item"]',
      'a[href*="/free-icon/"]',
      'img[src*="cdn-icons"]',
    ];
    const out = {};
    for (const s of sels) out[s] = document.querySelectorAll(s).length;
    return out;
  });

  const report = {
    elapsedMs: Date.now() - started,
    title,
    finalUrl,
    htmlLength: html.length,
    navError,
    hasDataId: html.includes('data-id'),
    hasIconItem: /icon--item|icon-item|search-result/i.test(html),
    hasCloudflare:
      /just a moment|cf-browser-verification|challenge-platform|attention required|cf-turnstile/i.test(
        html,
      ),
    hasTurnstile: /cf-turnstile|turnstile/i.test(html),
    hasCaptcha: /captcha|hcaptcha|recaptcha/i.test(html),
    statusSample: responses.slice(0, 25),
    bodyTextPreview: bodyText.replace(/\s+/g, ' ').trim().slice(0, 500),
    iconCounts,
  };

  const reportPath = path.join(OUT_DIR, 'report.json');
  const htmlPath = path.join(OUT_DIR, 'page.html');
  const shotPath = path.join(OUT_DIR, 'screenshot.png');

  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
  fs.writeFileSync(htmlPath, html, 'utf8');
  await page.screenshot({ path: shotPath, fullPage: false });

  console.log('\n=== Flaticon Puppeteer probe ===');
  console.log(JSON.stringify(report, null, 2));
  console.log('\nWrote:\n ', reportPath, '\n ', htmlPath, '\n ', shotPath);

  await browser.close();

  const ok =
    report.hasDataId || Object.values(iconCounts).some((n) => n > 0);
  if (ok) {
    console.log('\nRESULT: likely SUCCESS - search UI content found');
    process.exit(0);
  }
  if (report.hasCloudflare || report.hasTurnstile) {
    console.log('\nRESULT: BLOCKED / CHALLENGE - Cloudflare JS wall still active');
    process.exit(2);
  }
  console.log('\nRESULT: UNKNOWN - page loaded but no icon nodes detected');
  process.exit(3);
}

main().catch((err) => {
  console.error('FATAL', err);
  process.exit(1);
});
