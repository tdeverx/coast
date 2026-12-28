// Cuts the made-up artwork to what an email carries: at the top of the card, on a ticket, in a row and as a poster. Run it from the repository: node coast-next/more-emails/art.mjs
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const from = join(import.meta.dirname, '../for-you/art'), to = join(import.meta.dirname, 'art'), CARD = { day: [242, 242, 242], night: [24, 24, 25] }; // as in letter.ts
/** Down to the colour of the card, along a smooth curve like the skies of the other emails. */
const fade = ([r, g, b], width, height, begins) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="f" x2="0" y2="1">${Array.from({ length: 13 }, (_, i) => { const at = i / 12; return `<stop offset="${begins + (0.97 - begins) * at}" stop-color="rgb(${r},${g},${b})" stop-opacity="${at * at * (3 - 2 * at)}"/>`; }).join('')}</linearGradient></defs><rect width="100%" height="100%" fill="url(#f)"/></svg>`);
const cover = (color, alpha) => ({ input: { create: { width: 600, height: 260, channels: 4, background: { r: color, g: color, b: color, alpha } } } });
const save = (picture, name, quality = 78) => picture.jpeg({ quality, mozjpeg: true }).toFile(join(to, `${name}.jpg`));
await Promise.all(readdirSync(from).filter((name) => name.endsWith('-wide.webp')).flatMap((file) => {
  const id = file.replace('-wide.webp', ''), wide = join(from, file), tall = join(from, `${id}-tall.webp`);
  return [
    ...['day', 'night'].map((way) => save(sharp(wide).resize(880, 528).composite([{ input: fade(CARD[way], 880, 528, 0.5) }]), `${id}-${way}`)),
    ...[['day', 255, 0.62], ['night', 38, 0.6]].map(async ([way, over, alpha]) => save(sharp(await sharp(wide).resize(600, 260).blur(32).modulate({ saturation: 1.8 }).png().toBuffer()).composite([cover(over, alpha)]), `${id}-ticket-${way}`)),
    save(sharp(wide).resize(812, 457), `${id}-wide`), save(sharp(tall).resize(168, 252), `${id}-row`), save(sharp(tall).resize(264, 396), `${id}-poster`),
  ];
}));
// The posters on a leaning wall, like the walls of the networks.
const names = readdirSync(from).filter((name) => name.endsWith('-tall.webp')), WIDE = 190, HIGH = 285, APART = 20;
const round = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${HIGH}"><rect width="100%" height="100%" rx="20"/></svg>`);
const posters = await Promise.all(names.map((name) => sharp(join(from, name)).resize(WIDE, HIGH).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer()));
const spots = Array.from({ length: 7 * 5 }, (_, i) => { const column = i % 7, line = Math.floor(i / 7); return { input: posters[(column * 5 + line) % posters.length], left: column * (WIDE + APART), top: line * (HIGH + APART) + (column % 2 ? 0 : 110) }; });
const flat = await sharp({ create: { width: 7 * (WIDE + APART), height: 5 * (HIGH + APART) + 110, channels: 3, background: '#000' } }).composite(spots).png().toBuffer();
const leaning = await sharp(flat).rotate(10.8, { background: '#000' }).png().toBuffer(), { width, height } = await sharp(leaning).metadata();
for (const way of ['day', 'night']) await save(sharp(await sharp(leaning).extract({ left: Math.round((width - 880) / 2), top: Math.round((height - 528) / 2), width: 880, height: 528 }).png().toBuffer()).composite([{ input: fade(CARD[way], 880, 528, 0.4) }]), `wall-${way}`);
