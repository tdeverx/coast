import type { Attachment } from 'nodemailer';
import { pictures } from './pictures';

/** Everything Coast writes: what it is, what to do, and at most one of a ticket, a code or a few facts, with a button under it. The words are in letters.ts. */
export type Letter = {
  subject: string; title: string; line: string;
  code?: string;
  /** An invite: the code on the ticket, and what stands on the part that tears off. */
  ticket?: { code: string; once: string; until: string };
  facts?: [string, string][];
  link?: { text: string; href: string };
  after?: string;
  /** The weather over the sea at the top. */
  sky: 'dawn' | 'dusk' | 'night' | 'clear' | 'overcast';
  /** Who asks, as a square PNG in base64. Only on an invite: the rest is about someone's own account. */
  face?: string;
};

/*
 * A mail app knows no custom properties, no `color-mix` and none of our fonts, so the kit's values stand here worked out. The test beside it (tests/mail-letters.test.ts)
 * fails when the kit has others. Everything is written on the elements, for a light mail app. A dark one takes the other colours by class, in one media query.
 */
const rgb = (hex: string) => hex.slice(1).match(/../g)!.map((part) => parseInt(part, 16));
/** So much of one colour on another, as one solid colour. */
export const on = (top: string, share: number, under: string) => `#${rgb(top).map((part, i) => Math.round(part * share + rgb(under)[i]! * (1 - share)).toString(16).padStart(2, '0')).join('')}`;
const BLACK = '#000000', WHITE = '#ffffff';
export const kit = { ink: '#f1f3f7', rest: 0.7, quiet: 0.6, nest: 8, gap: 16, edge: 24, radius: 20, control: 44,
  hero: '800 34px/1', long: '800 28px/1.12', title: '800 20px/1.2', body: '650 14px/1.4', read: '500 14px/1.6', small: '600 11px/1.4' };
const { nest: NEST, gap: GAP, edge: EDGE, radius: RADIUS, control: CONTROL } = kit;
const FONT = `-apple-system,BlinkMacSystemFont,Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
export const type = (role: 'hero' | 'long' | 'title' | 'body' | 'read' | 'small') => `font:${kit[role]} ${FONT};${['hero', 'long', 'title'].includes(role) ? 'letter-spacing:-0.025em;' : ''}`;
/** What the card is made of. The pictures end in exactly this. */
export const CARD = { day: on(BLACK, 0.05, WHITE), night: on(kit.ink, 0.1, BLACK) };
const palette = (night: boolean) => {
  const ground = night ? BLACK : WHITE, ink = night ? kit.ink : BLACK, card = CARD[night ? 'night' : 'day'];
  return { ground, ink, card, soft: on(ink, kit.rest, card), less: on(ink, kit.quiet, ground), line: on(ink, night ? 0.2 : 0.12, ground), ticket: on(ink, 0.15, card), stub: on(ink, kit.rest, on(ink, 0.15, card)),
    piece: on(ink, night ? 0.1 : 0.05, card), button: night ? on(ink, 0.15, card) : BLACK, rim: night ? on(ink, 0.25, card) : BLACK, press: kit.ink };
};
const day = palette(false), night = palette(true);
/** Each class is one use of a colour. `style` writes the light one on the element, `dark` puts the other ones over it. */
const uses = {
  ground: (w) => `background-color:${w.ground};`, card: (w) => `background-color:${w.card};border-color:${w.line};`, ring: (w) => `background-color:${w.card};border-color:${w.card};`, hole: (w) => `background-color:${w.card};`,
  ink: (w) => `color:${w.ink};`, soft: (w) => `color:${w.soft};`, less: (w) => `color:${w.less};`, stub: (w) => `color:${w.stub};`,
  fill: (w) => `background-color:${w.ink};`,
  line: (w) => `border-top-color:${w.line};`, tear: (w) => `border-top-color:${w.card};`, ticket: (w) => `background-color:${w.ticket};`, track: (w) => `background-color:${w.ticket};`,
  piece: (w) => `background-color:${w.piece};border-color:${w.line};color:${w.ink};`, button: (w) => `background-color:${w.button};border-color:${w.rim};`, press: (w) => `color:${w.press};`,
} satisfies Record<string, (w: typeof day) => string>;
type Use = keyof typeof uses;
/** The class and the style of an element. The colour comes last, since a border has to be there before it has one. */
export const as = (use: Use, style = '') => `class="${use}" style="${style}${uses[use](day)}"`;
const dark = (ticket: boolean) => `${Object.entries(uses).map(([use, says]) => `.${use}{${says(night).replaceAll(';', ' !important;')}}`).join('')}.day{display:none !important;}.night{display:block !important;}${ticket ? '.ticket{background-image:url(cid:ticket-night) !important;}' : ''}`;

export const safe = (text: string) => text.replace(/[&<>"']/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[sign]!);
export const table = (inside: string, more = 'width="100%"') => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" ${more}>${inside}</table>`;
export const row = (style: string, inside: string, more = '') => `<tr><td style="${style}" ${more}>${inside}</td></tr>`;
export const words = (role: Parameters<typeof type>[0], use: Use, said: string, style = '', tag = 'div') => `<${tag} ${as(use, `margin:0;${type(role)}${style}`)}>${said}</${tag}>`;
export const space = (high: number) => `<div style="height:${high}px;line-height:${high}px;font-size:0">&nbsp;</div>`;
export const ends = (left: string, right: string) => table(`<tr><td align="left">${left}</td><td align="right">${right}</td></tr>`);
/** One picture for a light mail app and one for a dark one. Classic Outlook would show both, so the second isn't there for it. */
export const both = (name: string, wide: string, style: string) => {
  const one = (way: 'day' | 'night', hidden = '') => `<img class="${way}" src="cid:${name}-${way}" alt="" width="${wide}" style="display:${hidden || 'block'};border:0;${style}">`;
  return `${one('day')}<!--[if !mso]><!-->${one('night', 'none')}<!--<![endif]-->`;
};

/** The six pieces a code is typed into in Coast. Nothing stands between them, so it still copies as one number. On a narrow phone they give up some of their width. */
function pieces(digits: string) {
  const wide = 42, all = digits.length * wide + (digits.length - 1) * NEST, part = (n: number) => `${((100 * n) / all).toFixed(2)}%`;
  return `<div style="max-width:${all}px;margin:0 auto;font-size:0;white-space:nowrap">${[...digits].map((digit, i) => `<span ${as('piece', `display:inline-block;box-sizing:border-box;width:${part(wide)};margin-left:${i ? part(NEST) : 0};border:1px solid;border-radius:${GAP}px;${type('title')}line-height:50px;letter-spacing:0;text-align:center;`)}>${digit}</span>`).join('')}</div>`;
}
/** The kit's ticket (`Stub`): half a hole at either side and a line of them to tear along. The holes are the card painted over the paper, so they turn colour with it. */
export function stub({ above, big, left, right, role = 'hero' }: { above: string; big: string; left: string; right: string; role?: 'hero' | 'long' }) {
  const hole = (side: 'left' | 'right') => `<td width="${NEST}" align="${side}" style="line-height:0;font-size:0"><div ${as('hole', `width:${NEST}px;height:${2 * NEST}px;border-radius:${side === 'left' ? `0 ${NEST}px ${NEST}px 0` : `${NEST}px 0 0 ${NEST}px`};`)}></div></td>`;
  const inside = [
    row(`padding:${GAP}px ${GAP}px ${NEST}px;text-align:center`, `${words('small', 'stub', safe(above))}${space(4)}${words(role, 'ink', safe(big), role === 'hero' ? 'letter-spacing:0.04em;white-space:nowrap;' : '')}`),
    row('', table(`<tr>${hole('left')}<td style="padding:0 ${NEST}px"><div ${as('tear', 'height:0;line-height:0;font-size:0;border-top:2px dashed;')}></div></td>${hole('right')}</tr>`)),
    row(`padding:${NEST}px ${GAP}px ${GAP}px`, ends(words('small', 'ink', safe(left)), words('small', 'ink', safe(right)))),
  ].join('');
  return table(inside, `width="100%" ${as('ticket', `border-collapse:separate;border-radius:${RADIUS}px;overflow:hidden;background-image:url(cid:ticket-day);background-size:cover;background-position:center;`)}`);
}
export const facts = (all: [string, string][]) => table(all.map(([name, is], i) => `<tr><td ${as('line', `padding:${i ? GAP : 0}px 0 ${i < all.length - 1 ? GAP : 0}px;${i ? 'border-top:1px solid;' : ''}`)}>${ends(words('body', 'ink', safe(name)), words('body', 'soft', safe(is)))}</td></tr>`).join(''));
export const button = ({ text, href }: NonNullable<Letter['link']>) => table(`<tr><td align="center" ${as('button', 'border:1px solid;border-radius:999px;')}><a href="${safe(href)}" ${as('press', `display:block;padding:0 ${EDGE}px;${type('body')}line-height:${CONTROL - 2}px;text-decoration:none;white-space:nowrap;`)}>${safe(text)}</a></td></tr>`, 'width="100%" style="border-collapse:separate"');

/** The card with its picture at the top and everything in `parts` under it, the same distance apart. `picture` is the name of the one at the top. */
export function whole({ subject, parts, picture, face, ticket = false, link, after, host, choose }: { subject: string; parts: (string | false | undefined)[]; picture: string; face?: boolean; ticket?: boolean; link?: boolean; after?: string; host?: string; /** Where someone picks which emails they get. */ choose?: string }) {
  // Corners inside each other: the ticket has the kit's, the card that much more as stands between them.
  const corner = RADIUS + GAP, big = 96, ring = 4, whole = big + 2 * ring;
  // It takes no height itself, and starts half the picture's width down, less half of itself. A mail app that can't do that shows it above the picture.
  const who = face ? `<div style="max-height:0;position:relative;text-align:center"><div style="padding-top:34%;padding-top:calc(50% - ${whole / 2}px)"><div ${as('ring', `display:inline-block;border:${ring}px solid;border-radius:999px;`)}><img src="cid:face" alt="" width="${big}" style="display:block;border:0;width:${big}px;height:${big}px;border-radius:999px"></div></div></div>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${safe(subject)}</title>
<style>:root{color-scheme:light dark;}@media (prefers-color-scheme:dark){${dark(ticket)}}</style></head>
<body ${as('ground', 'margin:0;padding:0;')}>${table([
    row(`padding:${EDGE}px ${GAP}px`, table(`${row('', who + both(picture, '100%', `width:100%;height:auto;border-radius:${corner - 1}px ${corner - 1}px 0 0;`))}${row(`padding:${face ? EDGE + GAP : NEST}px ${GAP}px ${link ? GAP : EDGE}px;text-align:center`, parts.filter(Boolean).join(space(EDGE)))}`,
      `align="center" width="100%" ${as('card', `max-width:440px;margin:0 auto;border-collapse:separate;border:1px solid;border-radius:${corner}px;`)}`)),
    row(`padding:0 ${EDGE}px ${EDGE}px;text-align:center`, `${after ? words('small', 'less', safe(after).replace(' Not you?', '<br>Not you?'), 'text-wrap:balance;max-width:320px;margin:0 auto;') + space(GAP) : ''}${table(`<tr><td style="padding:0 ${NEST}px 0 0">${both('mark', '20', 'width:20px;height:20px;')}</td><td>${words('small', 'less', host ? `Coast on ${safe(host)}` : 'Coast')}</td></tr>`, 'align="center" style="margin:0 auto"')}${choose ? `${space(GAP)}<a href="${safe(choose)}" ${as('less', `${type('small')}text-decoration:underline;`)}>Choose your emails</a>` : ''}`),
  ].join(''), `width="100%" ${as('ground')}`)}</body></html>`;
}

/** One of Coast's own pictures, under the name an email shows it by. */
export const shown = (cid: string, name: keyof typeof pictures): Attachment => ({ cid, filename: `${cid}.${name.startsWith('mark') ? 'png' : 'jpg'}`, contentType: name.startsWith('mark') ? 'image/png' : 'image/jpeg', contentDisposition: 'inline', content: pictures[name], encoding: 'base64' });
/** As plain words and as a page, with the pictures it shows. Nothing is loaded from anywhere. `host` is the server it came from. */
export function letterParts(letter: Letter, host = ''): { text: string; html: string; attachments: Attachment[] } {
  const { title, line, code, link, after, face } = letter, rows = letter.facts, card = letter.ticket;
  const text = [title, line, card && `Invite code: ${card.code}\n${card.once}. ${card.until}.`, code, rows?.map(([name, is]) => `${name}: ${is}`).join('\n'), link && `${link.text}: ${link.href}`, after, host && `Coast on ${host}`].filter(Boolean).join('\n\n') + '\n';
  const parts = [
    `${words('long', 'ink', safe(title).replace(' to Coast', ' to&nbsp;Coast'), 'text-wrap:balance;', 'h1')}${space(NEST)}${words('read', 'soft', safe(line), 'text-wrap:balance;')}`,
    card && stub({ above: 'Invite code', big: card.code, left: card.once, right: card.until }), code && pieces(code), rows && facts(rows), link && button(link)];
  const html = whole({ subject: letter.subject, parts, picture: 'sky', face: !!face, ticket: !!card, link: !!link, after, host });
  const attachments = (['day', 'night'] as const).flatMap((way) => [shown(`sky-${way}`, `${letter.sky}-${way}`), shown(`mark-${way}`, `mark-${way}`), ...(card ? [shown(`ticket-${way}`, `ticket-${way}`)] : [])]);
  if (face) attachments.push({ cid: 'face', filename: 'face.png', contentType: 'image/png', contentDisposition: 'inline', content: face, encoding: 'base64' });
  return { text, html, attachments };
}
