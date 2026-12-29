// What someone can say is wrong with a title, in words both the server and the interface use, and how far a report is.
import type { MediaCardPresentation, MediaView } from '#lib/ui/types.js';

export type AboutId = 'picture' | 'sound' | 'subtitles' | 'pages' | 'lyrics' | 'other';
export type Sign = { id: string; name: string };
export type About = { id: AboutId; name: string; signs: Sign[] };
/** Told in their own words, without one of the ready ones. */
export const ownWords = 'own-words';
export const wordsLength = 300, lineLength = 2000;

const wrongLanguage = { id: 'wrong-language', name: 'Wrong language' };
const noSound = { id: 'no-sound', name: 'No sound' };
const outOfTime = { id: 'out-of-time', name: 'Out of time' };
const other = (...signs: Sign[]): About => ({ id: 'other', name: 'Something else', signs });
const screen: About[] = [
  { id: 'picture', name: 'Picture', signs: [{ id: 'stutters', name: 'It stutters or stops' }, { id: 'looks-bad', name: 'It looks bad' }, { id: 'wrong-one', name: 'It’s the wrong one' }] },
  { id: 'sound', name: 'Sound', signs: [wrongLanguage, outOfTime, noSound] },
  { id: 'subtitles', name: 'Subtitles', signs: [{ id: 'early-late', name: 'Too early or too late' }, wrongLanguage, { id: 'missing', name: 'They’re missing' }] },
  other({ id: 'wont-play', name: 'It won’t play' }, { id: 'wrong-details', name: 'Wrong picture or story' }),
];
const reading: About[] = [
  { id: 'pages', name: 'Pages', signs: [{ id: 'missing', name: 'Pages are missing' }, { id: 'wrong-order', name: 'They’re in the wrong order' }, { id: 'hard-to-read', name: 'Hard to read' }] },
  other({ id: 'wont-open', name: 'It won’t open' }, { id: 'wrong-one', name: 'It’s the wrong book' }, { id: 'wrong-details', name: 'Wrong cover or story' }),
];
const music: About[] = [
  { id: 'sound', name: 'Sound', signs: [{ id: 'skips', name: 'It skips or crackles' }, { id: 'wrong-one', name: 'It’s the wrong song' }, noSound] },
  { id: 'lyrics', name: 'Lyrics', signs: [outOfTime, { id: 'wrong-words', name: 'Wrong words' }] },
  other({ id: 'missing', name: 'A song is missing' }, { id: 'wrong-details', name: 'Wrong cover or names' }),
];
const game: About[] = [
  { ...other({ id: 'wrong-details', name: 'Wrong cover or story' }, { id: 'achievements', name: 'Achievements don’t match' }, { id: 'wrong-one', name: 'Wrong version' }), name: 'What it says' },
];
const byCategory: Record<string, About[]> = { screen, book: reading, comic: reading, music, game };
/** Everything there is to pick for a title, by its category. */
export const aboutsOf = (category: string): About[] => byCategory[category] ?? [];

export type Told = { category: string; about: AboutId; sign: string };
const low = (words: string) => words[0]!.toLowerCase() + words.slice(1);
/** What it is about and what is wrong with it, in one go. */
export function saysOf({ category, about, sign }: Told): string {
  const of = aboutsOf(category).find(({ id }) => id === about), noticed = of?.signs.find(({ id }) => id === sign)?.name;
  if (!of || !noticed) return of?.name ?? 'Something else';
  return about === 'other' ? noticed : `${of.name}: ${low(noticed)}`;
}

export type Place = { season?: number | null; episode?: number | null };
/** Season 4, episode 4. A special is one by its number, because season 0 means every season elsewhere. */
export function whereOf({ season, episode }: Place): string | undefined {
  if (season == null) return undefined;
  if (season === 0) return episode == null ? 'All specials' : `Special ${episode}`;
  return episode == null ? `All of season ${season}` : `Season ${season}, episode ${episode}`;
}
/** Behind other words, as short as it goes. */
export function shortWhere(place: Place): string | undefined {
  if (place.season && place.episode != null) return `S${place.season} E${place.episode}`;
  const where = whereOf(place);
  return where && low(where);
}
export const lineOf = (one: Told & Place): string => [saysOf(one), shortWhere(one)].filter(Boolean).join(', ');

/** Told, being looked at, fixed, and right again for whoever told it. Or it can't be fixed. */
export const stages = ['told', 'looking', 'fixed', 'good', 'no'] as const;
export type Stage = (typeof stages)[number];
/** Seerr knows two: everything that still needs someone is open there. */
export const openStage = (stage: Stage) => stage === 'told' || stage === 'looking';

export type ReportItem = MediaView | MediaCardPresentation;
export type ReportPerson = { id: string; name: string; avatar: string | null };
export type ReportLine = { id: string; text: string; at: string; mine: boolean; /** Not there for whoever you don't get to see. */ from?: { name: string; avatar: string | null } };
export type ReportEntry = Told & Place & {
  id: string;
  item: ReportItem;
  /** The very episode or season, where there is one. */
  part?: string;
  /** Seconds into it, when it was caught while it played. */
  moment?: number;
  stage: Stage;
  reason?: string;
  at: string;
  moved: string;
  /** Who said how far it is. */
  by?: string;
  mine: boolean;
  /** Everyone who has it, as far as you may know who. */
  people: ReportPerson[];
  many: number;
};
/** What Coast knows about the file it is about, for whoever fixes it. */
export type ReportFacts = { file?: string; subtitles?: string; device?: string; seerr: 'yes' | 'soon' | 'no' };
export type ReportLinks = { arr?: { name: 'Radarr' | 'Sonarr'; url: string }; seerr?: string; jellyfin?: string };
export type ReportPage = ReportEntry & { lines: ReportLine[]; keeper: string; facts?: ReportFacts; /** Answering is up to you. */ answers: boolean; /** Another copy can be asked for with your Seerr account. */ copies: boolean };
export type ReportWhere = Place & { id: string };
export type ReportAbout = {
  item: ReportItem;
  category: string;
  /** Where in a show, the closest first. The last is the whole show. */
  wheres: ReportWhere[];
  /** What others told already, and still needs someone. */
  known: ReportEntry[];
  keeper: string;
};
export const quickAnswers = ['On it', 'Which device is that on?', 'Try it again now', 'It’s the only copy there is'] as const;
export const whyNot = ['It’s the only copy there is', 'It works for me', 'That’s how it was made', 'It’s about to be removed'] as const;
