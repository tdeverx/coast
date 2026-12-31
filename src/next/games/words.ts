// What the pages of a game make of what Coast says about it. Nothing is asked from here, and nothing is a look.
import type { Featured, IconName } from 'coastal';
import type { GameAnswer, KnownVersions, Prize } from '#lib/games/pages.js';
import { long } from '../card/badges';
import { topicFacts } from '../page/facts';
import type { Line } from '../page/sheet';
import { workHero } from '../titles';
import { day, lately } from '../when';

/** Whole hours once there are a few: nobody counts the minutes of an evening. by hand: from when on */
const ROUND = 600;
export const time = (minutes: number) => long(minutes < ROUND ? minutes : Math.round(minutes / 60) * 60);
export const gotOf = (prizes: Prize[]) => prizes.filter(({ done }) => done).length;

export function gameHero({ card, story, year, genres, takes, minutes, last, finished }: GameAnswer, now = new Date(), leads = true): Featured {
  const left = takes && minutes && takes > minutes && !finished ? takes - minutes : undefined;
  return workHero(card, {
    story, facts: [year ? String(year) : '', ...topicFacts(genres.slice(0, 2), leads), takes ? `Takes about ${time(takes)}` : ''].filter(Boolean),
    note: finished ? 'You finished it' : minutes || last ? [last && `Played ${lately(last, now)}`, left && `about ${time(left)} to go`].filter(Boolean).join(', ') || `${time(minutes)} played` : card.available ? undefined : 'Not in your library',
  });
}
/** Your time in it, only what there is. */
export function timeIn({ minutes, days, longest, takes, last, finished }: GameAnswer, now = new Date()): { icon: IconName; label: string; value: string }[] {
  if (!minutes && !last) return [];
  return [
    ...(minutes ? [{ icon: 'clock' as const, label: 'Played', value: time(minutes) }] : []),
    ...(minutes && takes && !finished && takes > minutes ? [{ icon: 'hourglass' as const, label: 'Most people take', value: time(takes) }] : []),
    ...(days > 1 ? [{ icon: 'calendar' as const, label: 'Days with it', value: String(days) }] : []),
    ...(days > 1 && longest ? [{ icon: 'rising' as const, label: 'Longest day', value: time(longest) }] : []),
    ...(last ? [{ icon: 'history' as const, label: 'Last played', value: lately(last, now).replace(/^on /, '').replace(/^./, (first) => first.toUpperCase()) }] : []),
  ];
}
/** How long it takes, once there is more to say than the one time the top has. */
export function takesIn({ lengths: { story, extras, all } }: Pick<GameAnswer, 'lengths'>): Line[] {
  const lines = ([['play', 'The story', story], ['plus', 'With some of the rest', extras], ['trophy', 'Everything in it', all]] as const).flatMap(([icon, label, minutes]) => (minutes ? [{ icon, label, value: time(minutes) }] : []));
  return lines.length > 1 ? lines : [];
}
/** The game and its editions and ports: first what Coast knows, with your time in each, then what only the catalogue has, which has a page of its own. */
export function versionsIn({ id, versions }: Pick<GameAnswer, 'id' | 'versions'>, known?: KnownVersions): Line[] {
  const here = new Set(versions.map((one) => one.id)), on = (platforms: string[]) => platforms.join(', ') || undefined;
  const lines: Line[] = [
    ...versions.map((one) => ({ icon: 'gamepad' as const, label: one.name, line: on(one.platforms), value: one.minutes ? `${time(one.minutes)} played` : one.here ? 'You have it' : undefined })),
    ...(known?.items ?? []).filter((one) => !one.id || !here.has(one.id)).map((one) => ({ icon: 'gamepad' as const, label: one.label, line: on(one.platforms), href: one.id && one.id !== id ? `/games/${one.id}` : known?.source && `/games/igdb/${known.source}/${one.externalId}` })),
  ];
  return lines.length > 1 ? lines : [];
}
export const wonAt = ({ at, done }: Prize, now = new Date()) => (at ? day(new Date(at), now) : done ? 'You have it' : undefined);
