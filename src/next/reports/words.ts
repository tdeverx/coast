// What the pages about reports make of what Coast says: which sign stands for what, how far a report is, and how that is said. Nothing is asked from here, and nothing is a look.
import type { IconName, Step } from 'coastal';
import { clock } from 'coastal/plain';
import { lineOf, openStage, whereOf, type AboutId, type ReportEntry, type Stage } from '#lib/reports/model.js';
import { when } from '../requests/words';

export const icons: Record<AboutId, IconName> = { picture: 'image', sound: 'volume', subtitles: 'subtitles', pages: 'book', lyrics: 'chat', other: 'info' };
/** by hand: seconds before the moment someone caught, so it comes by again */
const BEFORE = 10;
export const startOf = (moment?: number) => (moment === undefined ? undefined : Math.max(0, moment - BEFORE));

/** `Season 4, episode 4, at 24:12`. Nothing for a whole title. */
export function placeOf(one: Pick<ReportEntry, 'season' | 'episode' | 'moment'>): string | undefined {
  const where = whereOf(one), { moment } = one;
  if (moment === undefined) return where;
  return where ? `${where}, at ${clock(moment)}` : `At ${clock(moment)}`;
}
/** What a part of a show is called to pick it. */
export const partOf = (place: Parameters<typeof whereOf>[0]) => whereOf(place) ?? 'The whole show';

/** How far it is, in words. `keeper` is who it went to. Without a name that is whoever reads this. */
export function stageOf({ stage, by }: Pick<ReportEntry, 'stage' | 'by'>, keeper: string): string {
  const names: Record<Stage, string> = { told: keeper ? `${keeper} knows` : 'Told', looking: 'Being looked at', fixed: by ? `Fixed, says ${by}` : 'Fixed', good: 'All good again', no: 'Can’t be fixed' };
  return names[stage];
}
/** How many have it, for one of them. */
export const manyOf = ({ many, mine, people }: Pick<ReportEntry, 'many' | 'mine' | 'people'>) => {
  if (many > 1) return `${many} people have this`;
  return mine ? 'Only you told so far' : people[0] ? `Only ${people[0].name} told so far` : 'One person told so far';
};
/** Everyone who has it by name, for whoever looks after it. */
export const together = ({ people }: Pick<ReportEntry, 'people'>) => new Intl.ListFormat('en-GB').format(people.map(({ name }) => name));
/** Under how far it is. */
export function underOf(one: ReportEntry): string {
  if (one.stage === 'no') return one.reason ?? 'It stays as it is';
  if (one.stage === 'fixed') return 'Is it right for you too?';
  return one.stage === 'good' ? 'Thanks for checking' : manyOf(one);
}

/** Each step with who took it and when. */
export function stepsOf(one: ReportEntry, keeper: string, now = new Date()): Step[] {
  const at = order[one.stage] ?? 0, who = one.by ?? keeper, moved = when(one.moved, now);
  return [
    { name: one.mine && keeper ? `You told ${keeper}` : 'Told', line: when(one.at, now), icon: 'flag' },
    { name: 'Being looked at', line: at === 1 && who ? `${who} is on it` : undefined, icon: 'eye' },
    { name: 'Fixed', line: at === 2 ? `${who ? `${who} says so, ` : ''}${low(moved)}`.trim() : undefined, icon: 'check' },
    { name: 'All good again', line: at === 3 ? moved : one.mine ? 'You say when' : undefined, icon: 'heart' },
  ];
}
const low = (text: string) => (/^(Just|Today|Yesterday)/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text);
const order: Partial<Record<Stage, number>> = { told: 0, looking: 1, fixed: 2, good: 3 };
/** How far along those it stands: in the middle of a step, or at the end of all of them. */
export const placeAt = ({ stage }: Pick<ReportEntry, 'stage'>) => { const at = order[stage] ?? 0; return at === 3 ? 3.99 : at + 0.5; };

/** One line for a list. */
export const rowOf = (one: ReportEntry) => (one.stage === 'no' && one.reason ? one.reason : lineOf(one));
/** Your own, by what you can do about them. */
export function groupsOf(all: readonly ReportEntry[]) {
  const at = (...stages: Stage[]) => all.filter(({ stage }) => stages.includes(stage));
  return [{ name: 'Is it right again?', all: at('fixed') }, { name: 'Being looked at', all: at('looking') }, { name: 'Told', all: at('told') }, { name: 'Done', all: at('good', 'no') }].filter((group) => group.all.length);
}
/** What waits for whoever answers. It comes with the most people first, and stays in that order. */
export const waitsOf = (all: readonly ReportEntry[]) => [{ name: 'New', all: all.filter(({ stage }) => stage === 'told') }, { name: 'Being looked at', all: all.filter(({ stage }) => stage === 'looking') }].filter((group) => group.all.length);
/** In the hub, about your own. Nothing once all of it is done. */
export function mineSaid(all: readonly ReportEntry[]): string | undefined {
  if (all.some(({ stage }) => stage === 'fixed')) return 'Something is fixed';
  const open = all.filter(({ stage }) => openStage(stage)).length;
  return open ? `${open} still open` : undefined;
}
