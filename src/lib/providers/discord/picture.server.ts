// The square picture of a movie or show on someone's Discord profile: its background art, with its logo low on a fade. TMDB
// hands out the art as a square by itself. With the logo on it Coast makes it, and Discord keeps it, so nobody there learns
// where this server is. Only what TMDB shows everyone is used.
import { solidIn, type Solid } from 'coastal/plain';
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import { getDb } from '#lib/server/db/index.js';
import { classifyFailure, logDiagnostic } from '#lib/server/diagnostics/index.js';
import { secureProviderFetch } from '#lib/server/security/provider-fetch.js';
import { getTmdb } from '../tmdb/connection.server';
import { putPicture } from './api.server';

/** by hand: the largest square TMDB hands out, and more than Discord shows. TMDB picks the part of the art worth seeing, where the middle often misses it. */
const SIDE = 600, SQUARE = `w${SIDE}_and_h${SIDE}_bestv2`;
/** by hand: shares of the side. A tall logo gets smaller, so that most of the art stays clear. */
const WIDE = 0.84, HIGH = 0.32, FOOT = 0.08;
/** by hand: of 255, how bright lettering is on average before it can be read on the fade. Measured on 120 logos: what was lost had 54 at the most. */
const BRIGHT = 60;
/** by hand: a dark logo with this much difference within it, or with this much of its box filled, turns into one white shape. Measured on the 13 dark ones: those that can be read have 44 and 0.54 at the most, the others 77 or 0.66. */
const APART = 60, FULL = 0.6;
/** by hand: how many other logos are looked at for a brighter one */
const OTHERS = 6;
/** by hand: how dark it is at the bottom edge */
const DARK = 0.5;
/** by hand: one blur over the other, in pixels, how far down the dim each begins, and how much further down all of it is there. So it grows without a step. */
const BLURS = [{ by: 2, from: 0 }, { by: 4, from: 0.08 }, { by: 8, from: 0.2 }, { by: 14, from: 0.36 }, { by: 22, from: 0.55 }], GROWS = 0.4;
/** From nothing to `most` between two heights, along a curve without an edge at either end. */
function eased(from: number, to: number, most: number) {
  const steps = 16, stops = Array.from({ length: steps + 1 }, (_, i) => { const at = i / steps; return `<stop offset="${from + (to - from) * at}" stop-opacity="${most * at * at * (3 - 2 * at)}"/>`; }).join('');
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}"><defs><linearGradient id="f" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${SIDE}">${stops}</linearGradient></defs><rect width="100%" height="100%" fill="url(#f)"/></svg>`);
}
/** One dim and one blur, from nothing at the top of the lettering to the bottom edge. All above it stays as it is. `high`: of the lettering, in pixels. */
async function fades(art: Buffer, high: number) {
  const top = 1 - FOOT - high / SIDE, at = (part: number) => top + (1 - top) * part;
  const soft = await Promise.all(BLURS.map(async ({ by, from }) => ({ input: await sharp(await sharp(art).blur(by).ensureAlpha().png().toBuffer()).composite([{ input: eased(at(from), at(Math.min(1, from + GROWS)), 1), blend: 'dest-in' }]).png().toBuffer() })));
  return [...soft, { input: eased(top, 1, DARK) }];
}
const PIXELS = 40_000_000, MINUTE = 60_000;

/** The name of a picture at TMDB, and nothing for one from anywhere else. */
export const atTmdb = (path: string | null | undefined) => /^(?:https:\/\/image\.tmdb\.org\/t\/p\/\w+)?\/([\w-]+\.(?:jpe?g|png|webp|svg))$/.exec(path ?? '')?.[1];
export const squareArt = (file: string) => `https://image.tmdb.org/t/p/${SQUARE}/${file}`;

type Logo = { data: Buffer; width: number; height: number; solid: Solid; /** `dark`: only white can it be read on the fade. `lost`: not even then, as it would be one white shape. */ is: 'bright' | 'dark' | 'lost' };
/** The pixels of a logo, where its lettering is, and whether that can be read on the fade. */
export async function readLogo(logo: Uint8Array): Promise<Logo> {
  const { data, info: { width, height } } = await sharp(logo, { limitInputPixels: PIXELS }).ensureAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const solid = solidIn(data, width, height);
  let light = 0, square = 0, there = 0, inside = 0;
  for (let i = 0; i < data.length; i += 4) {
    const much = data[i + 3]!, one = 0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!, x = i / 4 % width, y = Math.floor(i / 4 / width);
    there += much; light += much * one; square += much * one * one;
    if (x >= solid.left && x < solid.left + solid.width && y >= solid.top && y < solid.top + solid.height) inside += much / 255;
  }
  const mean = there ? light / there : 0, apart = there ? Math.sqrt(Math.max(0, square / there - mean * mean)) : 0;
  return { data, width, height, solid, is: !there ? 'lost' : mean >= BRIGHT ? 'bright' : apart > APART || inside / (solid.width * solid.height) > FULL ? 'lost' : 'dark' };
}
/** The art with the logo on it, as large as its lettering allows. A dark one turns white. */
export async function drawPicture(art: Uint8Array, { data: own, width, height, solid, is }: Logo): Promise<Uint8Array> {
  const data = Buffer.from(own);
  if (is !== 'bright') for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 255;
  const by = Math.min(SIDE * WIDE / solid.width, SIDE * HIGH / solid.height);
  const size = { width: Math.max(1, Math.round(width * by)), height: Math.max(1, Math.round(height * by)) };
  const left = Math.round((SIDE - solid.width * by) / 2 - solid.left * by), top = Math.round(SIDE * (1 - FOOT) - (solid.top + solid.height) * by);
  // A glow may reach past the picture, and that part is left out.
  const from = { left: Math.max(0, -left), top: Math.max(0, -top) }, part = { ...from, width: Math.min(size.width - from.left, SIDE - Math.max(0, left)), height: Math.min(size.height - from.top, SIDE - Math.max(0, top)) };
  const name = await sharp(data, { raw: { width, height, channels: 4 } }).resize({ ...size, fit: 'fill' }).png().toBuffer();
  const square = await sharp(art, { limitInputPixels: PIXELS }).rotate().resize(SIDE, SIDE, { fit: 'cover' }).removeAlpha().png().toBuffer();
  return sharp(square).composite([...await fades(square, solid.height * by), { input: await sharp(name).extract(part).png().toBuffer(), left: Math.max(0, left), top: Math.max(0, top) }]).jpeg({ quality: 88 }).toBuffer();
}

async function load(path: string): Promise<Uint8Array> {
  const response = await secureProviderFetch({ baseUrl: 'https://image.tmdb.org', approved: true, allowedPorts: [443], timeoutMs: 8000, maxResponseBytes: 10 * 1024 * 1024 }, `/t/p/${path}`);
  if (!response.ok) { await response.body?.cancel(); throw new Error('This picture can’t be had.'); }
  return new Uint8Array(await response.arrayBuffer());
}

/** What Discord keeps for us, by app, art and logo, and until when. Without an address it isn't tried again before that. */
const kept = new Map<string, { url?: string; until: number }>();
/** Discord takes no pictures like this. Not asked again for as long as Coast runs. */
let refused = false;
export const refusePictures = () => { refused = true; };
export const forgetPictures = () => { refused = false; kept.clear(); };

/** Discord writes into the address until when it is good. by hand: a new one is made twenty minutes before, which is as long as a status stands, and after an hour where it doesn't say */
function until(url: string) {
  const ends = parseInt(new URL(url).searchParams.get('ex') ?? '', 16) * 1000, now = Date.now();
  return ends > now ? ends - Math.min(20 * MINUTE, (ends - now) / 2) : now + 60 * MINUTE;
}
const logoAt = async (file: string) => readLogo(await load(`w500/${file.replace(/\.svg$/, '.png')}`));
/** The logo of a title that can be read: its own, else a bright one of the same title in the same language, else its own in white. */
async function readable(media: string, file: string): Promise<Logo | undefined> {
  const own = await logoAt(file);
  if (own.is === 'bright') return own;
  try {
    const [known] = await getDb().execute<{ id: string; kind: string }>(sql`select external_id as id, media_kind as kind from external_ids where media_id=${media} and provider='tmdb' and media_kind in ('movie','show') limit 1`);
    const others = known ? await (await getTmdb())?.logosLike(`${known.kind === 'movie' ? 'movie' : 'tv'}/${known.id}`, file, AbortSignal.timeout(8000)) : undefined;
    for (const other of (others ?? []).slice(0, OTHERS)) { const one = await logoAt(other).catch(() => undefined); if (one?.is === 'bright') return one; }
  } catch (cause) { logDiagnostic('warn', 'application.failed', { operation: 'social', failure: classifyFailure(cause) }); }
  return own.is === 'dark' ? own : undefined;
}
async function make(media: string, app: string, art: string, logo: string, access: () => Promise<string>): Promise<{ url?: string; until: number }> {
  const never = { until: Infinity }, soon = () => ({ until: Date.now() + 10 * MINUTE });
  let made: Uint8Array | undefined;
  try {
    const [back, name] = await Promise.all([load(`${SQUARE}/${art}`), readable(media, logo)]);
    made = name && await drawPicture(back, name);
  } catch (cause) { logDiagnostic('warn', 'application.failed', { operation: 'social', failure: classifyFailure(cause) }); return soon(); }
  if (!made) return never;
  const put = await putPicture(app, await access(), made);
  if (put.is === 'up') return { url: put.url, until: until(put.url) };
  if (put.is === 'no') { refusePictures(); logDiagnostic('warn', 'application.failed', { operation: 'social', failure: 'http' }); }
  return soon();
}

/** `plain`: the art alone. `made`: with the logo, kept by Discord. */
export type Pictures = { plain?: string; made?: string };
export async function picturesOf(media: string, app: string, access: () => Promise<string>): Promise<Pictures> {
  const rows = await getDb().execute<{ art: string | null; logo: string | null }>(sql`select backdrop_path as art, raw#>>'{artwork,logo}' as logo from metadata_snapshots where media_id=${media} and provider='tmdb' order by updated_at desc`);
  const all = Array.from(rows), art = all.map((row) => atTmdb(row.art)).find(Boolean), logo = all.map((row) => atTmdb(row.logo)).find(Boolean);
  if (!art) return {};
  const plain = squareArt(art);
  if (!logo || refused) return { plain };
  const key = `${app} ${art} ${logo}`;
  let had = kept.get(key);
  if (!had || had.until <= Date.now()) {
    had = await make(media, app, art, logo, access);
    kept.delete(key); kept.set(key, had);
    // by hand: more than are on at once, even on a large server
    for (const old of kept.keys()) { if (kept.size <= 300) break; kept.delete(old); }
  }
  return { plain, made: had.url };
}
