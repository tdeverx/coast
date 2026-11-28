import { expect, test } from 'bun:test';
import sharp from 'sharp';
import { trimLogo } from '../src/lib/providers/logo-crop.server';
import { tmdbArtworkUrl } from '../src/lib/providers/tmdb/artwork.server';

test('logo crops preserve faint pixels and image format', async () => {
  const pixels = Buffer.alloc(8 * 6 * 4);
  pixels.set([10, 20, 30, 5], (1 * 8 + 2) * 4);
  pixels.set([150, 160, 170, 255], (4 * 8 + 5) * 4);
  for (const format of ['png', 'webp'] as const) {
    const source = await sharp(pixels, { raw: { width: 8, height: 6, channels: 4 } }).toFormat(format, { lossless: true }).toBuffer();
    const cropped = (await trimLogo(source))!;
    expect(await sharp(cropped).metadata()).toMatchObject({ width: 4, height: 4, format, hasAlpha: true });
    const alpha = await sharp(cropped).extractChannel('alpha').raw().toBuffer();
    expect(alpha[0]).toBe(5);
    expect(alpha[15]).toBe(255);
  }
});

test('fully transparent, opaque and already tight logo images are preserved byte-for-byte', async () => {
  const empty = await sharp({ create: { width: 9, height: 7, channels: 4, background: '#ffffff00' } }).png().toBuffer();
  const tight = await sharp({ create: { width: 9, height: 7, channels: 4, background: '#11111188' } }).png().toBuffer();
  const opaque = await sharp({ create: { width: 9, height: 7, channels: 3, background: '#111111' } }).jpeg().toBuffer();
  for (const bytes of [empty, tight, opaque]) expect(await trimLogo(bytes)).toBe(bytes);
});

test('logo bounds include isolated pixels on each edge without re-encoding', async () => {
  const width = 9, height = 7;
  const pixels = Buffer.alloc(width * height * 4);
  for (const [x, y] of [[5, 0], [0, 3], [8, 2], [4, 6]]) pixels[(y * width + x) * 4 + 3] = 1;
  const source = await sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer();
  expect(await trimLogo(source)).toBe(source);
});

test('only supported TMDB logo URLs use the cropped artwork variant when the disk cache is disabled', () => {
  const url = 'https://image.tmdb.org/t/p/w780/example.png';
  expect(tmdbArtworkUrl(url, false, true)).toBe('/api/v1/artwork/tmdb/w780/example.png?variant=logo-v1');
  expect(tmdbArtworkUrl(url, false)).toBe(url);
  expect(tmdbArtworkUrl(url, true)).toBe('/api/v1/artwork/tmdb/w780/example.png');
  expect(tmdbArtworkUrl('https://example.invalid/example.png', true, true)).toBe('https://example.invalid/example.png');
});
