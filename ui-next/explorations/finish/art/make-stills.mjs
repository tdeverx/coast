// Small pictures of the awards, from the 3D models. Run the dev server for this exploration first:
//   EXPLORATION=finish bun run --bun vite --config ui-next/explorations/vite.config.mjs
//   node ui-next/explorations/finish/art/make-stills.mjs
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : ['card', 'ticket', 'ticket-premiere', 'coin-silver', ...['season', 'film', 'challenge', 'week', 'country', 'postcard', 'album', 'book', 'game'].map(x => `coin-${x}`), 'weekly', 'passport', 'postcard', 'arcade', 'stamp', 'stamp-airmail', 'stamp-engraved'];
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--enable-unsafe-swiftshader'] }), page = await browser.newPage({ viewport: { width: 360, height: 360 }, reducedMotion: 'reduce' });
page.on('console', m => m.type() === 'error' && console.log(m.text()));
for (const id of ids) {
  await page.goto(`http://127.0.0.1:4360/?still=${id}`); await page.waitForSelector('[data-ready=true]', { timeout: 120000 });
  const png = (await page.screenshot({ omitBackground: true })).toString('base64');
  const webp = await page.evaluate(async b => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 360; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', .86).split(',')[1]; }, png);
  writeFileSync(new URL(`${id}.webp`, import.meta.url), Buffer.from(webp, 'base64')); console.log(id);
}
await browser.close();
