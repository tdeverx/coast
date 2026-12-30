// Draws the icons of the installed app from Coast's mark: `bun scripts/app-icons.ts`. Run it again when the mark changes.
import sharp from 'sharp';

const mark = 'static/coast-mark.png', ground = '#000000', side = 1024;
/** The mark without the room round it, in white. */
const shape = await sharp(mark).ensureAlpha().extractChannel('alpha').trim().toBuffer({ resolveWithObject: true });
async function drawn(share: number, back: boolean, round = false) {
  const width = Math.round(side * share), alpha = await sharp(shape.data).resize({ width }).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
  const { height } = alpha.info;
  const white = await sharp({ create: { width, height, channels: 3, background: '#ffffff' } }).joinChannel(alpha.data, { raw: { width, height, channels: 1 } }).png().toBuffer();
  const icon = await sharp({ create: { width: side, height: side, channels: 4, background: back ? ground : '#00000000' } }).composite([{ input: white }]).png().toBuffer();
  if (!round) return icon;
  // Where nothing cuts the icon to a shape it brings its own, with corners that never stop curving.
  const at = (turn: number) => [Math.cos(turn), Math.sin(turn)].map(one => side / 2 * (1 + Math.sign(one) * Math.abs(one) ** 0.4));
  const path = Array.from({ length: 360 }, (_, step) => at(step * Math.PI / 180).join(',')).join(' ');
  return sharp(icon).composite([{ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><polygon points="${path}"/></svg>`), blend: 'dest-in' }]).png().toBuffer();
}
const [any, whole, bare] = await Promise.all([drawn(0.62, true, true), drawn(0.56, true), drawn(0.9, false)]);
for (const [name, icon, size] of [['icon-192', any, 192], ['icon-512', any, 512], ['icon-whole-512', whole, 512], ['icon-apple', whole, 180], ['badge', bare, 96]] as const)
  await sharp(icon).resize(size).png({ compressionLevel: 9 }).toFile(`static/app/${name}.png`);
