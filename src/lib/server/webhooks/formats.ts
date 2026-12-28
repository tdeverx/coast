// How each of them wants its news, and what its address has to look like. Pure, so it can be tested.
import { AppError } from '../security/errors';
import type { Format, News } from '#lib/webhooks/model.js';

export type Letter = { url: URL; headers: Record<string, string>; body: string };
/** Ports they usually have, besides those an admin opened for services. */
export const usualPorts: Record<Format, number[]> = { discord: [443], ntfy: [80, 443, 2586], gotify: [80, 443, 8080], 'home-assistant': [80, 443, 8123], other: [80, 443] };
const wrong = (message: string) => new AppError(400, message, 'invalid_input');
const discord = /^\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+\/?$/, discords = ['discord.com', 'discordapp.com', 'ptb.discord.com', 'canary.discord.com'];
const portOf = (url: URL) => Number(url.port || (url.protocol === 'https:' ? 443 : 80));

/** The address, once it can be one of that kind. */
export function addressOf(format: Format, written: string, home: boolean, ports: number[] = []): URL {
  const url = URL.parse(written.trim());
  if (!url || !['http:', 'https:'].includes(url.protocol)) throw wrong('Enter the whole address, with https:// in front.');
  if (url.username || url.password || url.hash) throw wrong('Enter the address without a name, a password or a # in it.');
  // Whoever is on the way could read the key, and use it.
  if (url.protocol === 'http:' && !home) throw wrong('Use an address with https://. One with http:// only works on your own network.');
  if (format === 'discord' && !(url.protocol === 'https:' && discords.includes(url.hostname) && discord.test(url.pathname))) throw wrong('That isn’t a Discord webhook. Copy it from the channel’s settings, under Integrations.');
  if (format === 'ntfy' && !/\/[\w-]{1,64}$/.test(url.pathname)) throw wrong('Enter the address with your topic at the end, like https://ntfy.sh/my-topic.');
  if (format === 'home-assistant' && !/\/api\/webhook\/[^/]+$/.test(url.pathname)) throw wrong('Enter the address of the webhook, with /api/webhook/ and its ID at the end.');
  if (format === 'gotify') url.pathname = url.pathname.replace(/\/(?:message)?\/?$/, '');
  if (format !== 'other' && format !== 'discord') url.search = '';
  if (![...usualPorts[format], ...ports].includes(portOf(url))) throw wrong(`Port ${portOf(url)} isn’t open. Add it to Ports, under What may be connected.`);
  return url;
}

const most = 10, long = 100;
const short = (text: string, to = long) => (text.length > to ? `${text.slice(0, to - 1).trimEnd()}…` : text);
/** Ten lines at the most, and how many more there are. */
export const linesOf = ({ lines }: Pick<News, 'lines'>) => [...lines.slice(0, most).map((line) => short(line.replace(/\s+/g, ' ').trim())), ...(lines.length > most ? [`and ${lines.length - most} more`] : [])];
/** A title is only ever text, also where the other side reads Markdown. */
const plain = (text: string) => text.replace(/[\\*_~`|>#[\]()<@-]/g, '\\$&');

/** One request, ready to go. `sign` is for the ones that can check who it is from. */
export function letterOf(format: Format, address: URL, secret: string | null, news: News, { id, at, site, sign }: { id: string; at: Date; site: URL | null; sign: (secret: string, stamp: string, body: string) => string }): Letter {
  const title = short(news.title), lines = linesOf(news), message = lines.join('\n') || title, link = site ? new URL(news.path, site).href : undefined, loud = news.kind === 'trouble';
  // Without lines the title is the message, and isn't said twice.
  const over = lines.length ? title : undefined;
  const json = (value: unknown, headers: Record<string, string> = {}, url = address): Letter => ({ url, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(value) });
  switch (format) {
    case 'discord': return json({ embeds: [{ title: plain(title), url: link, description: lines.map(plain).join('\n') || undefined, timestamp: at.toISOString() }], allowed_mentions: { parse: [] } });
    // Its JSON goes to the root of the server, with the topic in it.
    case 'ntfy': {
      const [, root, topic] = /^(.*\/)([^/]+)$/.exec(address.pathname)!, url = new URL(address);
      url.pathname = root!;
      return json({ topic, title: over, message, priority: loud ? 4 : 3, click: link }, secret ? { authorization: `Bearer ${secret}` } : {}, url);
    }
    case 'gotify': {
      const url = new URL(address);
      url.pathname = `${address.pathname.replace(/\/$/, '')}/message`;
      return json({ title: over, message, priority: loud ? 7 : 4, extras: link && { 'client::notification': { click: { url: link } } } }, { 'x-gotify-key': secret ?? '' }, url);
    }
    default: {
      const letter = json({ id, kind: news.kind, title, message, lines, url: link, at: at.toISOString() });
      if (secret) { const stamp = String(Math.floor(Date.now() / 1000)); Object.assign(letter.headers, { 'x-coast-timestamp': stamp, 'x-coast-signature': `sha256=${sign(secret, stamp, letter.body)}` }); }
      return letter;
    }
  }
}
