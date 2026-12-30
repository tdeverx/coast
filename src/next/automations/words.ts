// What the Automations tab says and offers, worked out from what the server handed over. No looks and no asking in here.
import type { FlowPlace, IconName } from 'coastal';
import { blockOf, blocks, open, says, subjects, type Block, type Option, type Scope, type Value } from '#lib/automations/blocks.js';
import { can, cannot, runs } from '#lib/automations/hooked.js';
import type { Automation, How } from '#lib/automations/ready.js';
import { against, againstAt, find, lacks, plain, type Step } from '#lib/automations/steps.js';
import type { AutomationsView } from '#lib/server/automations/view.server.js';
import { day, time, weekday } from '../when';

/** One automation as the server hands it over, with how it stands. */
export type One = Automation & { runs: boolean; cannot: string[]; lacks?: string; /** Holds back until it is quiet, right now. */ waits: boolean; /** Nothing is connected that it could run for. */ missing: boolean; next?: string };
type Sent<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K] };
export type Held = Sent<AutomationsView['held'][number]>;
export type Asked = Sent<AutomationsView['asked'][number]>;
export type Stands = AutomationsView['standing'][number];
export type Level = NonNullable<Stands['level']>;
export type View = Pick<AutomationsView, 'you' | 'may' | 'paused' | 'developer'> & { all: One[]; held: Held[]; asked: Asked[]; standing: Stands[] };
/** One time it did something, or would have. */
export type Run = { id: string; title: string; line: string; state: string; ways: string[]; when: string };
/** What was changed about one and is not saved yet. */
export type Edit = Partial<Pick<Automation, 'name' | 'on' | 'how' | 'locked' | 'steps' | 'skips'>>;
export type Choice = { value: string; label: string };

export const levels: { value: Level; label: string }[] = [{ value: 'good', label: 'Good' }, { value: 'reduced', label: 'Reduced' }, { value: 'low', label: 'Low' }];
export const levelWord = (level: Level) => levels.find(({ value }) => value === level)!.label;
export const iconOf = ({ icon }: { icon: string }) => icon as IconName;
export const isTask = ({ about }: Pick<Automation, 'about'>) => about === 'tasks';
/** Something that happens starts it, and only this task. It has nothing to set, so nothing to put back, and a copy of it would have no start. */
export const byEvent = (one: Pick<Automation, 'steps'>) => { const start = one.steps[0] && blockOf(one.steps[0].block); return !!start?.task && !start.options; };

/** One with what was changed about it. What Coast can't do of it follows from the steps it has now. */
export function laid(one: One, edit?: Edit): One {
  if (!edit) return one;
  const next = { ...one, ...edit };
  if (!edit.steps) return next;
  // What the server says beside that, like that no service is connected, stays.
  const before = new Set(cannot(one.steps));
  return { ...next, runs: runs(edit.steps), lacks: lacks(edit.steps), cannot: [...cannot(edit.steps), ...one.cannot.filter((line) => !before.has(line))] };
}
/** One that is on only takes steps that work, so halfway through a change they wait here until they do. */
export const halfway = (one: Pick<Automation, 'on' | 'steps' | 'about'>) => one.on && !isTask(one) && !!lacks(one.steps);

/** Whether it stands still. A pause leaves Coast's own tasks on their timing, and only developer mode stops those. */
export const halted = (one: Pick<Automation, 'locked' | 'about'>, { paused, developer }: Pick<View, 'paused' | 'developer'>) =>
  developer || (!isTask(one) && (paused === 'owner' || (paused === 'admin' && !one.locked)));
/** How it is, in as few words as say it. */
export function stateOf(one: One, view: Pick<View, 'paused' | 'developer'>): string {
  if (one.missing) return 'Not available';
  if (!one.on) return 'Off';
  if (one.lacks) return 'Needs a look';
  if (!one.runs) return 'Can’t run yet';
  if (halted(one, view)) return 'Paused';
  return { try: 'Trying out', ask: 'Asks you first', does: 'On' }[one.how];
}
/** What stands under its name: that only the owner changes it, or when it runs next. */
export function lineOf(one: One, view: Pick<View, 'paused' | 'developer' | 'you'>, now = new Date()): string | undefined {
  if (one.locked && !view.you.owner) return 'Locked';
  if (!one.on || one.missing || halted(one, view)) return undefined;
  return one.waits ? 'Waits until it’s quiet' : one.next && when(one.next, now);
}
/** What there is to say about it on its own page. */
export function said(one: One, view: Pick<View, 'developer' | 'you'>): string | undefined {
  const still = one.locked && !view.you.owner && 'Only the owner can change this.', half = halfway(one);
  return [still, view.developer && 'Everything stands still in developer mode.', half ? `${one.lacks} Until then it goes on as it was.` : one.lacks, ...one.cannot].filter(Boolean).join(' ') || undefined;
}

const minute = 60_000;
/** Midnights between the two, by the clock of whoever looks. */
const nights = (from: Date, to: Date) => Math.round((new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime() - new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime()) / (1440 * minute));
/** When something will be: `In 4 minutes`, `Today, 18:30`, `Sunday`. */
export function when(at: string, now = new Date()): string {
  const then = new Date(at), left = Math.round((then.getTime() - now.getTime()) / minute), days = nights(now, then);
  if (left < 1) return 'Any moment';
  if (left < 60) return left === 1 ? 'In a minute' : `In ${left} minutes`;
  return days === 0 ? `Today, ${time(then)}` : days === 1 ? `Tomorrow, ${time(then)}` : days < 7 ? weekday(then) : day(then, now);
}
/** When something was. */
export function was(at: string, now = new Date()): string {
  const then = new Date(at), days = nights(then, now);
  if (now.getTime() - then.getTime() < minute) return 'Now';
  return days <= 0 ? time(then) : days === 1 ? 'Yesterday' : days < 7 ? weekday(then) : day(then, now);
}

/** Why a request waits. Coast tries one that waits for quota again by itself, and nobody knows when that works. */
export function why(why: string, at?: string, now = new Date()): string {
  if (why === 'quota') return 'waits for quota';
  if (why === 'watch') return 'waits until they start one of their last';
  if (why === 'ask') return 'waits for an answer';
  if (why === 'wait') { const then = at && when(at, now); return then && then !== 'Any moment' ? `goes ${then.replace(/^[IT]/, (first) => first.toLowerCase())}` : 'goes any moment'; }
  return 'goes any moment';
}
/** The same for whoever asked. */
export const whyYours = (reason: string) => ({ quota: 'Waits until you have quota again', watch: 'Start one of your last requests first', ask: 'Waits for an answer', wait: 'Waits a while before it goes' })[reason] ?? 'Goes any moment';
/** How someone stands: by hand before what was worked out. */
export const standsAt = ({ byHand, level }: Pick<Stands, 'byHand' | 'level'>): Level => byHand ?? level ?? 'good';
export const watchedLine = ({ watched, of }: Pick<Stands, 'watched' | 'of'>) => (of ? `Watched ${watched ?? 0} of the last ${of}` : 'Nothing to go by yet');
/** What someone may ask for in Seerr. */
export type Quota = NonNullable<Awaited<ReturnType<typeof import('#lib/server/automations/view.server.js')['personQuota']>>>;
export const quotaKinds = [{ value: 'movie', label: 'Movies', icon: 'film' }, { value: 'tv', label: 'Seasons', icon: 'layers' }] as const;
export const days = (many: number) => (many ? `every ${many === 1 ? 'day' : `${many} days`}` : 'in all');
export const inDays = (many: number) => days(many).replace(/^./, (first) => first.toUpperCase());
/** Why it is what it is, for whoever it is about. */
export function earned({ moved }: Pick<Quota, 'moved'>): string | undefined {
  if (!moved) return undefined;
  const by = Math.max(Math.abs(moved.to.movie - moved.from.movie), Math.abs(moved.to.tv - moved.from.tv)), some = by === 1 ? 'one' : `${by}`, saw = moved.of ? `You watched ${moved.watched} of the last ${moved.of} you asked for, so you` : 'You';
  return moved.way === 'more' ? `${saw} got ${some} more.` : `${saw} got ${some} less. Watch what you ask for and it goes up again.`;
}
/** Whether an admin can answer it. What asks someone about their own request or stream is theirs. */
export function forAdmins(asked: Pick<Asked, 'automationId' | 'step'>, all: Pick<Automation, 'id' | 'how' | 'steps'>[]): boolean {
  const one = all.find(({ id }) => id === asked.automationId), at = one && asked.step ? find(one.steps, asked.step) : undefined;
  return !!at && (one!.how === 'ask' || ['admin', 'remove'].includes(at.list[at.at]!.block));
}
/** Whether it asks to remove something for good. */
export function removes(asked: Pick<Asked, 'automationId' | 'step'>, all: Pick<Automation, 'id' | 'steps'>[]): boolean {
  const one = all.find(({ id }) => id === asked.automationId), at = one && asked.step ? find(one.steps, asked.step) : undefined;
  return at?.list[at.at]!.block === 'remove';
}

/** By itself or not. A task runs or it doesn't. */
export const acts: { value: How; label: string; line?: string }[] = [{ value: 'try', label: 'Only tries it out', line: 'Writes down what it would do' }, { value: 'ask', label: 'Asks an admin first' }, { value: 'does', label: 'By itself' }];

/** Blocks by what they are about, in the order of the subjects. What Coast can do today comes first in each. */
export const bySubject = (from: readonly Block[]) => subjects.map((subject) => ({ ...subject, blocks: from.filter(({ of }) => of === subject.id).sort((a, b) => +can(b.id) - +can(a.id)) })).filter(({ blocks }) => blocks.length);

/** What can start it. A task keeps its own. */
export const starts = (may: ReadonlySet<Scope>): Block[] => open(blocks, may).filter(({ as, task }) => as === 'When' && !task);
/** What can come in at a place. A task that goes every so often learns to wait until it's quiet, and no other learns anything. */
export function fits(one: Pick<Automation, 'steps' | 'about'>, place: FlowPlace, may: ReadonlySet<Scope>): Block[] {
  if (!find(one.steps, place.after)) return [];
  const all = open(blocks, may).filter((block) => block.as !== 'When' && !block.old && !againstAt(block, one.steps, place));
  if (!isTask(one)) return all;
  return place.after === one.steps[0]?.id && ['every', 'scan'].includes(one.steps[0]!.block) && !one.steps.some(({ block }) => block === 'until-quiet') ? all.filter(({ id }) => id === 'until-quiet') : [];
}
/** What else can stand where a step stands: of the same sort, with the same ways on. */
export function others(one: Pick<Automation, 'steps' | 'about'>, step: Step, may: ReadonlySet<Scope>): Block[] {
  const at = find(one.steps, step.id), block = blockOf(step.block);
  if (!at || isTask(one)) return [];
  return open(blocks, may).filter((other) => other.as === block.as && !other.task && (!other.old || other.id === block.id) && !against(other, at.before) && JSON.stringify(other.ways) === JSON.stringify(block.ways));
}
/** What starts it can only be another one, and a task stays what it is. */
export const goes = (one: Pick<Automation, 'steps' | 'about'>, step: Step) => (isTask(one) ? step.block === 'until-quiet' : step.id !== one.steps[0]?.id);
/** Coast keeps these as they are: which task it is and how fast it goes, for now. */
export const fixed = (one: Pick<Automation, 'about'>, step: Step) => isTask(one) && step.block === 'job';
/** The choices of an option, with what it is set to when that is none of them, like a timing from before automations. */
export function choicesOf(option: Option, now: Value, may: ReadonlySet<Scope>): Choice[] {
  if (option.kind !== 'choice' && option.kind !== 'several') return [];
  const all = option.kind === 'choice' ? open(option.options, may) : option.options;
  return typeof now === 'string' && !all.some(({ value }) => value === now) ? [{ value: now, label: says(option, now) || now }, ...all] : all;
}
/** Whether something typed is what the option takes. */
export function takes(option: Option, typed: string): boolean {
  if (option.kind === 'number') return /^\d{1,5}$/.test(typed) && +typed >= (option.min ?? 0) && +typed <= (option.max ?? 99999);
  return option.kind === 'time' ? /^([01]\d|2[0-3]):[0-5]\d$/.test(typed) : typed.length <= 200;
}
/** The few worth changing without the canvas. What a task waits for was put in by hand, so all of that is among them. */
export const few = (one: Pick<Automation, 'steps' | 'about'>) => [...plain(one.steps), ...(isTask(one) ? one.steps.filter(({ block, plain }) => block === 'until-quiet' && !plain).flatMap((step) => blockOf(step.block).options!.map((option) => ({ step, option, label: option.id === 'streams' ? 'Quiet means streams, at most' : 'Waits no longer than' }))) : [])];
/** Steps with one thing about them done, and the ones before left as they were. */
export function changed<T>(steps: Step[], does: (steps: Step[]) => T): { steps: Step[]; came: T } {
  const next = structuredClone(steps), came = does(next);
  return { steps: next, came };
}
