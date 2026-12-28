// Which blocks Coast can run today. The rest can be set and is kept: what starts, checks, waits or asks and isn't here keeps the
// whole automation from running, and something it would do that isn't here is left out when it runs, and says so.
import { blockOf } from './blocks';
import { flat, type Step } from './steps';

export const hooked: ReadonlySet<string> = new Set([
  'request', 'time', 'every', 'person', 'quiet', 'audience', 'access', 'fails', 'member',
  'quota', 'started', 'habit', 'standing', 'title', 'hours', 'streams',
  'wait', 'until-watched', 'until-quota', 'until-quiet', 'until',
  'keep', 'admin', 'still',
  'approve', 'decline', 'note', 'set', 'bitrate', 'job', 'round-up', 'save',
]);
/** Settings Coast keeps but can't follow yet, by block and option, with what happens instead. */
const unheard: Record<string, Record<string, (now: unknown) => string | undefined>> = {
  access: { what: (now) => (now === 'an-invitation' ? 'Nobody can ask for an invitation yet, so this doesn’t start.' : undefined) },
  job: { speed: (now) => (now === 'full' ? undefined : 'Coast can’t slow a task down yet, so it runs at full speed.') },
};
const words = (step: Step) => `“${blockOf(step.block).label}”`;
/** Whether it can run at all: everything that leads somewhere is something Coast can do. */
export const runs = (steps: Step[]) => flat(steps).every((step) => hooked.has(step.block) || blockOf(step.block).as === 'Then');
/** What Coast can't do of it yet, in sentences for whoever sets it. */
export function cannot(steps: Step[]): string[] {
  const said = new Set<string>();
  for (const step of flat(steps)) {
    if (!hooked.has(step.block)) said.add(blockOf(step.block).as === 'Then' ? `Coast can’t do ${words(step)} yet. It leaves that step out.` : `Coast can’t do ${words(step)} yet, so this doesn’t run.`);
    for (const [option, why] of Object.entries(unheard[step.block] ?? {})) { const line = why(step.set[option]); if (line) said.add(line); }
  }
  return [...said];
}
