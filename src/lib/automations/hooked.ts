// Which blocks Coast can run today. The rest can be set and is kept: what starts, checks, waits or asks and isn't here keeps the
// whole automation from running, and something it would do that isn't here is left out when it runs, and says so.
import { blockOf } from './blocks';
import { sharers } from './share';
import { askedBefore, flat, type Step } from './steps';

export const hooked: ReadonlySet<string> = new Set([
  'request', 'time', 'every', 'scan', 'nightly', 'person', 'weekly', 'quiet', 'audience', 'access', 'fails', 'member', 'mail-due', 'news-due', 'access-ends',
  'playable', 'arrived', 'airs', 'watched', 'finished', 'dropped', 'rated', 'busy', 'calm', 'answered', 'ready', 'stuck', 'joined', 'device', 'signed-out', 'friend', 'tip',
  'quota', 'started', 'habit', 'lately', 'standing', 'title', 'hours', 'streams',
  'bandwidth', 'day', 'genre', 'year', 'score', 'age', 'there', 'seen', 'seasons', 'waiting', 'away', 'friends', 'group', 'may',
  'wait', 'until-watched', 'until-quota', 'until-quiet', 'until', 'until-day', 'until-there', 'until-done', 'until-back',
  'keep', 'admin', 'still', 'question',
  'approve', 'decline', 'note', 'set', 'more-quota', 'less-quota', 'bitrate', 'job', 'round-up', 'save', 'share', 'stop', 'slow', 'extend', 'sign-out', 'mark', 'again', 'remove',
]);
const has = (now: unknown, ...some: string[]) => (Array.isArray(now) ? now.some((one) => some.includes(one)) : some.includes(`${now}`));
/** Only things Coast doesn't notice. */
const deaf = (now: unknown) => Array.isArray(now) && !!now.length && now.every((one) => has(one, 'emails', 'webhooks'));
/** Tasks that don't go in pieces, so there is nothing to rest between. */
const whole = new Set(['artwork-copies', 'worlds', 'emails-and-newsletters', 'webhooks', 'memberships-and-access', 'statistics', 'backup']);
/** Settings Coast keeps but can't follow yet, by block and option, with what happens instead. */
const unheard: Record<string, Record<string, (now: unknown, set: Step['set']) => string | undefined>> = {
  job: { speed: (now, { which }) => (now === 'full' || !whole.has(`${which}`) ? undefined : 'This task goes in one piece, so it always runs at full speed.') },
  access: { what: (now) => (now === 'playing' ? 'Nobody can ask for playing by itself yet, so this doesn’t run.' : undefined) },
  fails: { what: (now) => (deaf(now) ? 'Coast doesn’t notice failed emails or webhooks yet, so this doesn’t run.' : has(now, 'emails', 'webhooks') ? 'Coast doesn’t notice failed emails or webhooks yet.' : undefined) },
};
const words = (step: Step) => `“${blockOf(step.block).label}”`;
/** Whether it can run at all: everything that leads somewhere is something Coast can do, and what starts it can happen. */
export const runs = (steps: Step[]) => !(steps[0]?.block === 'access' && steps[0].set.what === 'playing') && !(steps[0]?.block === 'fails' && deaf(steps[0].set.what)) && flat(steps).every((step) => hooked.has(step.block) || blockOf(step.block).as === 'Then');
/** Whether Coast can do this block today. */
export const can = (id: string) => hooked.has(id);
/** What Coast can't do of it yet, in sentences for whoever sets it. */
export function cannot(steps: Step[]): string[] {
  const said = new Set<string>(), sharing = sharers(steps);
  for (const step of flat(steps)) {
    if (!hooked.has(step.block)) said.add(blockOf(step.block).as === 'Then' ? `Coast can’t do ${words(step)} yet. It leaves that step out.` : `Coast can’t do ${words(step)} yet, so this doesn’t run.`);
    if (step.block === 'save' && !askedBefore(steps, step)) said.add('Nothing was asked before “Keep it for later”, so nothing is asked again.');
    if (step.block === 'share' && !sharing.includes(step)) said.add('Coast shares the bandwidth only right after “Someone starts or stops watching”, or after a check of the hours, the streams, the title or the standing. It leaves that step out.');
    for (const [option, why] of Object.entries(unheard[step.block] ?? {})) { const line = why(step.set[option], step.set); if (line) said.add(line); }
  }
  return [...said];
}
