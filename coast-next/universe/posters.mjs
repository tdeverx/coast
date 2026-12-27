// Draws the stand-in posters: the drawn scene of a title with its name on it, as a real poster has. Run once, the pictures are kept in art/.
//   NODE_PATH=$(npm root -g) node coast-next/universe/posters.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { universes } from '../../ui-next/explorations/universe/library.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const here = import.meta.dirname, art = resolve(here, '../../ui-next/explorations/universe/art'), out = resolve(here, 'art');
mkdirSync(out, { recursive: true });
const inter = readFileSync(resolve(here, '../../coastal/fonts/InterVariable.woff2')).toString('base64');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 300, height: 450 } });
await page.setContent(`<style>@font-face{font-family:I;src:url(data:font/woff2;base64,${inter});font-weight:100 900}
  *{margin:0}body{width:300px;height:450px;overflow:hidden;background:#000;color:#fff}img{position:absolute;width:100%;height:100%;object-fit:cover}
  i{position:absolute;inset:40% 0 0;background:linear-gradient(transparent,#000c 70%)}
  p{position:absolute;inset:auto 18px 26px;text-align:center;text-wrap:balance;line-height:.95}
  .a{font:900 40px/.95 I;letter-spacing:-.04em;text-transform:uppercase}.b{font:300 34px/1.05 I;letter-spacing:.12em;text-transform:uppercase}.c{font:italic 900 40px/.95 I;letter-spacing:-.05em}.d{font:700 36px/1 "DejaVu Serif","Liberation Serif",serif}</style><img><i></i><p></p>`);
if (!process.argv.includes('--logos')) for (const u of universes) for (const title of u.titles) {
  const src = `data:image/webp;base64,${readFileSync(resolve(art, `${title.id}.webp`)).toString('base64')}`;
  const seen = await page.evaluate(async (from) => { const image = new Image(); image.src = from; await image.decode(); const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 750 }), on = c.getContext('2d'); on.filter = 'brightness(.62) saturate(1.1)'; on.drawImage(image, 0, 0); return c.toDataURL('image/webp', 0.74).split(',')[1]; }, src);
  // The scenes are brighter than a still of a film, and words stand on them, so the wide one is darker.
  writeFileSync(resolve(out, `${title.id}-w.webp`), Buffer.from(seen, 'base64'));
  const look = 'acbd'[Math.max(0, u.strands.findIndex(({ id }) => id === title.strand)) % 4];
  const data = await page.evaluate(async ({ src, name, look, ink }) => {
    const img = document.querySelector('img'), p = document.querySelector('p');
    img.src = src; await img.decode(); await document.fonts.ready;
    p.className = look; p.textContent = name; p.style.color = ink; p.style.fontSize = '';
    let size = parseFloat(getComputedStyle(p).fontSize);
    while (size > 14 && (p.scrollWidth > p.clientWidth || p.offsetHeight > 150)) p.style.fontSize = `${--size}px`;
  }, { src, name: title.name, look, ink: title.colours[3] ?? '#fff' });
  const png = await page.screenshot({ type: 'png' });
  const webp = await page.evaluate(async (from) => { const image = new Image(); image.src = `data:image/png;base64,${from}`; await image.decode(); const c = Object.assign(document.createElement('canvas'), { width: 300, height: 450 }); c.getContext('2d').drawImage(image, 0, 0); return c.toDataURL('image/webp', 0.78).split(',')[1]; }, png.toString('base64'));
  writeFileSync(resolve(out, `${title.id}.webp`), Buffer.from(webp, 'base64'));
}
// A stand-in for the franchise's logo: only its name, see-through round it. The real ones are not ours to keep here.
for (const [i, { id, name }] of universes.entries()) {
  const logo = await page.evaluate(async ({ name, face }) => {
    await document.fonts.load(face, name);
    await document.fonts.ready;
    const c = document.createElement('canvas'), on = c.getContext('2d'), set = () => { on.font = face; on.letterSpacing = '-3px'; on.fillStyle = '#fff'; on.textBaseline = 'alphabetic'; };
    set(); c.width = Math.ceil(on.measureText(name).width) + 6; c.height = 76; set(); on.fillText(name, 3, 73);
    return c.toDataURL('image/webp', 1).split(',')[1];
  }, { name: name.toUpperCase(), face: ['900 98px I', 'italic 900 98px I', '300 98px I'][i % 3] });
  writeFileSync(resolve(out, `logo-${id}.webp`), Buffer.from(logo, 'base64'));
}
await browser.close();
