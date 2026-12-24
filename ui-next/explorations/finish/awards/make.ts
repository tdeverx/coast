// Fills Coast's own award designs (renderers/awards, untouched) with this page's made-up titles.
// `before` is how it arrives. `after` is the one thing that then happens to it: a hole is punched, a stamp lands, a stub tears.
import { prepare, regionName, ticketStyles, watchWeek, dayKey } from '../../../../renderers/awards/index.js';
import type { Art, Design, Inscription } from '../../../../renderers/awards/index.js';
import { wide, titles } from '../../shared/data';
import type { Award } from '../cases';
const pictures = new Map<string, Promise<Art>>();
const picture = (id: string) => { let p = pictures.get(id); if (!p) pictures.set(id, p = (async () => { const i = new Image(); i.src = wide(id); await i.decode(); const art = prepare(i); art.depthFrame = tone(art.frame); return art; })()); return p; };
/** The live app works out real depth with a model. Here the picture's own light and dark stands in for it. */
function tone(frame: HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.filter = 'grayscale(1) blur(3px) contrast(1.3)'; g.drawImage(frame, 0, 0, 512, 512); return c; }
/** The made-up titles have no logos, so their names are set in Coast's own type. */
function wordmark(name: string): Art {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, words = name.split(' '), lines: string[] = [];
  for (const w of words) { const last = lines.at(-1); if (last && (last + ' ' + w).length <= 11) lines[lines.length - 1] = `${last} ${w}`; else lines.push(w); }
  c.width = 900; c.height = 150 * lines.length + 30; g.font = '850 150px InterVariable, Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-6px';
  lines.forEach((l, i) => g.fillText(l, 450, 92 + i * 150, 880)); return prepare(c);
}
const today = dayKey(new Date()), daysAgo = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return dayKey(d); };
export type Made = { form: string; before: Design; after?: Design; inscription: Inscription; side?: 'front' | 'back' };
export async function make(award: Award, art: string, of: string, name = 'Morgan'): Promise<Made> {
  await document.fonts.load('850 150px InterVariable').catch(() => {});
  const t = titles[art], scene = await picture(art), front = wordmark(of), series = t.kind === 'show', id = `${series ? 'tv' : 'movie'}/${art}`, year = '2026';
  const design = { front, scene, sceneItem: { id, title: of, year }, title: of, year, medium: series ? 'Series' : 'Film', issueNumber: '1', stats: { genre: t.meta.split(',')[0] }, edition: award.edition, rimMetal: 'silver', iridescence: 'off', filmArea: 'all', cardFinish: 'original', milestone: award.achievement ?? 'season', ticketShape: 'classic', arcadeStrip: [], week: null, travel: null, admission: null } as unknown as Design;
  const inscription = { name, date: today, achievement: award.name };
  if (award.form === 'ticket') { const ticket = { serial: '0127', party: 'Friday Film Club', holder: name, guests: [name, 'Joss', 'Devi'], admission: null }, admission = { stamp: { x: .42, y: .5, angle: -.12 } };
    const base = { ...design, ticketStyles: ticketStyles(), ticket } as Design; return { form: 'ticket', before: base, after: { ...base, ticket: { ...ticket, admission }, admission }, inscription }; }
  if (award.form === 'weekly') { // The week that ends today, so every day is really in the past.
    const names = ['Night Ferry', 'Saltglass', 'Hollow Tide', 'Emberline', 'Saltglass', 'Paper Astronomers', of], monday = new Date(); monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
    const week = (n: number) => { let i = 0; return watchWeek(dayKey(monday), () => { const k = i++; return k < n ? names[k] : null; }); };
    return { form: 'weekly', before: { ...design, week: week(6) }, after: { ...design, week: week(7) }, inscription }; }
  if (award.form === 'passport' || award.form === 'postcard') { const list = award.form === 'passport' ? [award.also!, of] : ['Night Ferry', 'Low Sun', 'The Amber Route', of], country = regionName(award.country!);
    const entries = list.map((title, i) => { const a = i === list.length - 1 ? front : wordmark(title); return { id: `movie/${title}`, country: award.country!, title, dates: [i === list.length - 1 ? today : daysAgo(40 - i * 9)], added: i, imprint: trim(a) }; });
    const travel = (n: number) => ({ country, code: award.country!, entries: entries.slice(0, n), total: n, page: 1, scene: null, previewScene: scene });
    return { form: award.form, before: { ...design, travel: travel(list.length - 1) }, after: { ...design, travel: travel(list.length) }, inscription }; }
  if (award.form === 'arcade') { const first = { serial: 411, title: award.also!, art: wordmark(award.also!) }, mine = { serial: 412, title: of, art: front }; return { form: 'arcade', before: { ...design, arcadeStrip: [first] }, after: { ...design, arcadeStrip: [first, mine] }, inscription }; }
  return { form: award.form, before: design, inscription, side: award.form === 'coin' ? 'back' : 'front' };
}
/** A logo's own box, without the square it was prepared in. */
function trim(a: Art) { const w = a.frame.width * a.widthFraction, h = a.frame.height * a.heightFraction, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(a.frame, (a.frame.width - w) / 2, (a.frame.height - h) / 2, w, h, 0, 0, w, h); return c; }
/** Where each sits in its square stage, from the renderer's own sizes: 2.69 across, seen straight on. */
const V = 2.69, box = (w: number, h: number, r: number, turn: number) => ({ w: w / V, h: h / V, r, turn });
export const boxes: Record<string, { w: number; h: number; r: number; turn: number }> = {
  card: box(1.4, 1.96, .044, 20), ticket: box(2.23, .99, .01, -10), coin: box(2, 2, .5, -17), weekly: box(2.18, 1.36, .035, -10), passport: box(2.17, 1.54, .03, -10), postcard: box(2.18, 1.38, .012, -10), arcade: box(1.16, 1.64, .04, -10), stamp: box(1.55, 1.89, .005, -10), 'stamp-airmail': box(2.12, 1.27, .005, -10)
};
