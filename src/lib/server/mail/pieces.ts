import type { Attachment } from 'nodemailer';
import { as, button, ends, facts as rows, kit, safe, shown, space, stub, table, type, whole, words, type Letter } from './letter';

/**
 * The emails someone chose: about titles, friends and what comes round. They are made of these pieces, one under the other, on the same card as Coast's letters.
 * What each one says is in ../emails/words.ts. A mail app loads nothing, so every picture goes along.
 */
export type Picture = { cid: string; /** A JPEG in base64. */ content: string };
/** The same thing for a light and for a dark mail app. */
export type Pair = { day: string; night: string };
export type Piece = { html: string; text: string; pictures?: Picture[] };
export type Message = {
  subject: string; title: string; line: string;
  /** A picture that fades into the card, or the weather where there is none. */
  top?: Pair; sky: Letter['sky'];
  /** A title's own picture, blurred, for the ticket. Without it the ticket has Coast's. */
  ticket?: Pair;
  /** Whoever asks, as a square PNG in base64. */
  face?: string;
  pieces?: (Piece | false | undefined)[];
  link?: { text: string; href: string }; after?: string;
};
/** One title on a line: its poster, what it is, and what stands at the end of the line. */
export type Line = { name: string; line: string; end?: string; act?: { text: string; href: string }; picture?: Picture };
const { nest: NEST, gap: GAP, radius: RADIUS } = kit;
const cell = (i: number, last: number) => as('line', `padding:${i ? GAP : 0}px 0 ${i < last ? GAP : 0}px;${i ? 'border-top:1px solid;' : ''}`);
const said = (...all: (string | false | undefined)[]) => all.filter(Boolean).join(', ');
const known = (all: { picture?: Picture }[]) => all.flatMap(({ picture }) => picture ?? []);
const pairs = <T>(all: T[], many: number) => Array.from({ length: Math.ceil(all.length / many) }, (_, at) => all.slice(at * many, at * many + many));

export const facts = (all: [string, string][]): Piece => ({ html: rows(all), text: all.map(([name, is]) => `${name}: ${is}`).join('\n') });
export const ticket = (says: { above: string; big: string; left: string; right: string }): Piece => ({ html: stub({ ...says, role: 'long' }), text: [says.big, says.above, said(says.left, says.right)].join('\n') });
/** Somebody's own words, with the lines as they wrote them. */
export const own = (text: string): Piece => ({ html: `<div style="text-align:left">${words('read', 'ink', safe(text).replaceAll('\n', '<br>'))}</div>`, text });
/** Titles under each other. */
export const list = (all: Line[]): Piece => ({
  pictures: known(all), text: all.map(({ name, line, end, act }) => `${said(name, line, end)}${act ? `\n${act.text}: ${act.href}` : ''}`).join('\n'),
  html: table(all.map(({ name, line, end, act, picture }, i) => `<tr><td ${cell(i, all.length - 1)}>${table(`<tr><td width="56" style="padding:0 ${GAP}px 0 0">${picture ? `<img src="cid:${picture.cid}" alt="" width="56" style="display:block;border:0;width:56px;height:84px;border-radius:${RADIUS - NEST}px">` : `<div ${as('fill', `width:56px;height:84px;border-radius:${RADIUS - NEST}px;opacity:0.15;`)}></div>`}</td><td align="left" valign="middle">${words('body', 'ink', safe(name))}${words('read', 'soft', safe(line))}</td>${end || act ? `<td align="right" valign="middle" style="padding:0 0 0 ${NEST}px;white-space:nowrap">${end ? words('small', 'ink', safe(end)) : ''}${act ? `${end ? space(NEST) : ''}<a href="${safe(act.href)}" ${as('ink', `${type('small')}text-decoration:underline;`)}>${safe(act.text)}</a>` : ''}</td>` : ''}</tr>`)}</td></tr>`).join('')),
});
/** Posters, three beside each other. by hand: the gap is shared so all three are equally wide. */
export const posters = (all: (Line & { picture: Picture })[]): Piece => ({
  pictures: known(all), text: all.map(({ name, line }) => said(name, line)).join('\n'),
  html: table(pairs(all, 3).map((some, at) => `<tr>${[0, 1, 2].map((i) => { const one = some[i]; return `<td width="33.33%" valign="top" align="left" style="padding:${at ? GAP : 0}px ${[6, 3, 0][i]}px 0 ${[0, 3, 6][i]}px">${one ? `<img src="cid:${one.picture.cid}" alt="" width="100%" style="display:block;border:0;width:100%;height:auto;border-radius:${RADIUS}px">${space(NEST)}${words('small', 'ink', safe(one.name))}${one.line ? words('small', 'soft', safe(one.line)) : ''}` : ''}</td>`; }).join('')}</tr>`).join(''), 'width="100%" style="table-layout:fixed"'),
});
/** The one that leads, across the whole card. */
export const large = ({ name, line, picture }: Line & { picture: Picture }): Piece => ({ pictures: [picture], text: said(name, line), html: `<img src="cid:${picture.cid}" alt="" width="100%" style="display:block;border:0;width:100%;height:auto;border-radius:${RADIUS}px">${space(NEST)}${words('body', 'ink', safe(name))}${words('read', 'soft', safe(line))}` });
/** Only by name, in two columns: what has no picture, and what a full month has no more room for. */
export const names = (all: Line[]): Piece => ({
  text: all.map(({ name, line }) => said(name, line)).join('\n'),
  html: table(pairs(all, 2).map((some, at) => `<tr>${[0, 1].map((i) => `<td width="50%" valign="top" align="left" style="padding:${at ? NEST : 0}px ${i ? 0 : NEST}px 0 ${i ? NEST : 0}px">${some[i] ? `${words('small', 'ink', safe(some[i].name))}${some[i].line ? words('small', 'soft', safe(some[i].line)) : ''}` : ''}</td>`).join('')}</tr>`).join(''), 'width="100%" style="table-layout:fixed"'),
});
export type Day = { day: string; date: string; all: { name: string; line: string }[] };
/** A day, large, and what comes on it. */
export const days = (all: Day[]): Piece => ({
  text: all.map(({ day, date, all: each }) => `${day} ${date}: ${each.map(({ name, line }) => said(name, line)).join('; ')}`).join('\n'),
  html: table(all.map(({ day, date, all: each }, i) => `<tr><td ${cell(i, all.length - 1)}>${table(`<tr><td width="56" valign="top" align="left" style="padding:0 ${GAP}px 0 0">${words('small', 'soft', safe(day))}${words('long', 'ink', safe(date))}</td><td align="left" valign="middle">${each.map(({ name, line }) => `${words('body', 'ink', safe(name))}${words('read', 'soft', safe(line))}`).join(space(NEST))}</td></tr>`)}</td></tr>`).join('')),
});
/** A few numbers beside each other. */
export const numbers = (all: [much: string, of: string][]): Piece => ({
  text: all.map((one) => one.join(' ')).join(', '),
  html: table(`<tr>${all.map(([much, of]) => `<td width="${(100 / all.length).toFixed(2)}%" align="center">${words('hero', 'ink', safe(much))}${space(NEST)}${words('small', 'soft', safe(of))}</td>`).join('')}</tr>`, 'width="100%" style="table-layout:fixed"'),
});
/** Most to least, as lines as long as they are much. */
export const bars = (all: { name: string; much: number; says: string }[]): Piece => {
  const most = Math.max(1, ...all.map(({ much }) => much));
  return { text: all.map(({ name, says }) => said(name, says)).join('\n'),
    html: table(all.map(({ name, much, says }, i) => `<tr><td style="padding:${i ? GAP : 0}px 0 0">${ends(words('body', 'ink', safe(name)), words('body', 'soft', safe(says)))}${space(NEST)}<div ${as('track', `height:${NEST}px;border-radius:999px;font-size:0;line-height:0;`)}><div ${as('fill', `width:${Math.max(2, Math.round((100 * much) / most))}%;height:${NEST}px;border-radius:999px;`)}></div></div></td></tr>`).join('')) };
};
/** A heading over what follows. With `apart` it has more room above it, in an email with several of them. */
export const part = (title: string, inside: (Piece | false | undefined)[], apart = false): Piece => {
  const all = inside.filter((one): one is Piece => !!one);
  return { pictures: all.flatMap(({ pictures }) => pictures ?? []), text: `${title}\n${all.map(({ text }) => text).join('\n')}`,
    html: `${apart ? space(GAP) : ''}<div style="text-align:left">${words('title', 'ink', safe(title), '', 'h2')}${space(GAP)}${all.map(({ html }) => html).join(space(GAP))}</div>` };
};

const jpeg = (cid: string, content: string): Attachment => ({ cid, filename: `${cid}.jpg`, contentType: 'image/jpeg', contentDisposition: 'inline', content, encoding: 'base64' });
/** As plain words and as a page. `host` is the server it came from, `choose` is where someone picks which emails they get. */
export function messageParts({ subject, title, line, top, sky, ticket: art, face, pieces = [], link, after }: Message, { host = '', choose }: { host?: string; choose?: string } = {}): { text: string; html: string; attachments: Attachment[] } {
  const all = pieces.filter((one): one is Piece => !!one), torn = all.some(({ html }) => html.includes('cid:ticket-'));
  const html = whole({ subject, picture: 'sky', face: !!face, ticket: torn, link: !!link, after, host, choose, parts: [
    `${words('long', 'ink', safe(title), 'text-wrap:balance;', 'h1')}${line ? `${space(NEST)}${words('read', 'soft', safe(line), 'text-wrap:balance;')}` : ''}`, ...all.map((one) => one.html), link && button(link)] });
  const text = [title, line, ...all.map((one) => one.text), link && `${link.text}: ${link.href}`, after, host && `Coast on ${host}`, choose && `Choose your emails: ${choose}`].filter(Boolean).join('\n\n') + '\n';
  const attachments = (['day', 'night'] as const).flatMap((way) => [
    top ? jpeg(`sky-${way}`, top[way]) : shown(`sky-${way}`, `${sky}-${way}`), shown(`mark-${way}`, `mark-${way}`), ...(torn ? [art ? jpeg(`ticket-${way}`, art[way]) : shown(`ticket-${way}`, `ticket-${way}`)] : [])]);
  if (face) attachments.push({ cid: 'face', filename: 'face.png', contentType: 'image/png', contentDisposition: 'inline', content: face, encoding: 'base64' });
  for (const { cid, content } of new Map(all.flatMap(({ pictures }) => pictures ?? []).map((one) => [one.cid, one])).values()) attachments.push(jpeg(cid, content));
  return { text, html, attachments };
}
