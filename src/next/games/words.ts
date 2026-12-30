// What the pages of a game make of what Coast says about it. Nothing is asked from here, and nothing is a look.
import type { Featured, IconName } from 'coastal';
import type { GameAnswer, Prize } from '#lib/games/pages.js';
import { long } from '../card/badges';
import { topicFacts } from '../page/facts';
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
export const wonAt = ({ at, done }: Prize, now = new Date()) => (at ? day(new Date(at), now) : done ? 'You have it' : undefined);
