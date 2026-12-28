// Saves what draw.ts paints. Start the page first (vite.config.mjs), then: node coast-next/emails/draw.mjs
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await browser.newPage();
page.on('pageerror', (error) => console.error(error.message));
await page.goto('http://127.0.0.1:4399/draw.html');
await page.waitForFunction(() => 'drawn' in window, undefined, { timeout: 15000 });
const made = await page.evaluate(() => window.drawn), at = mkdtempSync(join(tmpdir(), 'emails-'));
for (const [name, picture] of Object.entries(made)) {
  const png = join(at, `${name}.png`);
  writeFileSync(png, Buffer.from(picture.split(',')[1], 'base64'));
  execFileSync('convert', [png, '-quality', '82', '-sampling-factor', '4:2:0', '-strip', join(import.meta.dirname, 'art', `${name.replaceAll(' ', '-')}.jpg`)]);
}
await browser.close();
await import('./pack.mjs');
