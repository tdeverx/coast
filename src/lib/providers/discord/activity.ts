// What someone is on, as it stands on their Discord profile. Pure, so it can be tested.

/** The switches of a linked account, by the names Coast keeps them under, and how each one starts. */
export const discordStart = { statusOn: false, showScreen: true, showMusic: true, showReading: true, showJoin: true, signsIn: false };
export type DiscordSettings = typeof discordStart;
export const discordSwitches = Object.keys(discordStart) as (keyof DiscordSettings)[];
export const discordSettings = (kept: Record<string, unknown>) => Object.fromEntries(discordSwitches.map((key) => [key, typeof kept[key] === 'boolean' ? kept[key] : discordStart[key]])) as DiscordSettings;

export type On = {
  category: 'screen' | 'music' | 'reading';
  title: string;
  /** The show an episode is of, or who made it. */
  of: string | null;
  season: number | null; episode: number | null; year: number | null;
  art: string | null;
  paused: boolean;
  /** When it began and ends, in milliseconds, for what Coast knows the place in. */
  start: number | null; end: number | null;
};
export type Activity = {
  type: 0 | 2 | 3; name: string; application_id: string; platform: 'desktop'; details?: string; state?: string;
  timestamps?: { start: string; end: string }; assets?: { large_image: string; large_text: string }; buttons?: string[]; metadata?: { button_urls: string[] };
};

/** Discord takes two characters at the least and 128 at the most. */
const fits = (text: string | null | undefined, most = 128) => { const said = text?.trim(); return !said || said.length < 2 ? undefined : said.length > most ? `${said.slice(0, most - 1).trimEnd()}…` : said; };
/** Like S1 E2 “Half Loop”. One that is only numbered has no title to say. */
function episodeOf(season: number, episode: number, title: string) {
  const number = `S${season} E${episode}`, name = fits(title, 128 - number.length - 3);
  return name && !/^(?:episode\s*)?\d+$/i.test(name) ? `${number} “${name}”` : number;
}
/** Covers from where everyone can see them. One that only this server has stays here, and so does its address. */
export function publicArt(path: string | null): string | undefined {
  if (!path) return undefined;
  if (/^\/[\w-]+\.(?:jpe?g|png|webp)$/.test(path)) return `https://image.tmdb.org/t/p/w500${path}`;
  try { const url = new URL(path); return url.protocol === 'https:' && ['image.tmdb.org', 'covers.openlibrary.org', 'comicvine.gamespot.com'].includes(url.hostname) && url.href.length <= 300 ? url.href : undefined; } catch { return undefined; }
}

/** What Coast is, for whoever sees it there. It says nothing about this server. */
const home = { label: 'Coast on GitHub', url: 'https://github.com/tdeverx/coast' };
/** `asks`: their number at Discord, where whoever would like to watch along writes to them. Nothing in it opens Coast or says where it is.
 *  `picture`: one that was found or made for it, in place of its cover. */
export function activityOf(on: On, app: string, asks?: string, picture?: string): Activity {
  const kind = on.category === 'screen' ? 3 : on.category === 'music' ? 2 : 0, episode = on.season !== null && on.episode !== null;
  // Discord says Watching and Listening to by itself, and has no word for reading.
  const name = kind === 3 ? (episode && on.of) || on.title : kind === 2 ? on.of || on.title : 'Coast';
  const details = kind === 3 ? (episode ? episodeOf(on.season!, on.episode!, on.title) : on.year ? String(on.year) : undefined) : kind === 2 ? (on.of ? on.title : undefined) : `Reading ${on.title}`;
  const buttons = [...(asks ? [{ label: 'Ask to join', url: `https://discord.com/users/${asks}` }] : []), home];
  const art = picture ?? publicArt(on.art), about = fits(name) ?? 'Coast';
  return {
    type: kind, name: about, application_id: app, platform: 'desktop',
    details: fits(details), state: on.paused ? 'Paused' : kind === 0 ? fits(on.of) : undefined,
    timestamps: !on.paused && on.start !== null && on.end !== null && on.end > on.start ? { start: String(Math.round(on.start)), end: String(Math.round(on.end)) } : undefined,
    assets: art ? { large_image: art, large_text: fits(kind === 0 ? on.title : name) ?? about } : undefined,
    buttons: buttons.map(({ label }) => label), metadata: { button_urls: buttons.map(({ url }) => url) },
  };
}

/** by hand, in milliseconds: how far the place may drift before it counts as a jump. A player tells its place now and then, and never to the second. */
const drift = 8000;
export function sameActivity(one: Activity | null | undefined, other: Activity): boolean {
  if (!one) return false;
  const bare = ({ timestamps: _, ...rest }: Activity) => rest, near = (a?: string, b?: string) => (a === undefined) === (b === undefined) && Math.abs(Number(a ?? 0) - Number(b ?? 0)) <= drift;
  return Bun.deepEquals(JSON.parse(JSON.stringify(bare(one))), JSON.parse(JSON.stringify(bare(other)))) && near(one.timestamps?.start, other.timestamps?.start) && near(one.timestamps?.end, other.timestamps?.end);
}
