// Every automation, what waits because of one, and how everyone stands, as Coast keeps them. What is changed shows at once, is sent one after the other, and is then read again.
import { startGround, type Ground } from 'coastal/studio';
import { api, ApiError, message } from '#lib/ui/client.js';
import { name } from '#lib/automations/blocks.js';
import { ownSteps, type starters } from '#lib/automations/ready.js';
import { again as copied, type Step } from '#lib/automations/steps.js';
import { told } from '../notes/told';
import { changed, halfway, isTask, laid, type Asked, type Edit, type Held, type Level, type One, type Quota, type Run, type Stands, type View } from './words';

const get = <T>(path: string) => api<T>(path, undefined, 'GET');
const base = 'admin/automations';
/** The server said no, and would say it again. */
const refused = (cause: unknown) => cause instanceof ApiError && cause.status >= 400 && cause.status < 500;

/** An automation stands on the dots of a canvas until someone picks something else. */
export const startsOn: Ground = { ...startGround, on: 'dots' };

export class Kept {
  /** What every automation stands on, the next time too. */
  ground = $state.raw<Ground>(startsOn);
  stage = $state<'loading' | 'ready' | 'failed' | 'closed'>('loading');
  #view = $state.raw<View>();
  /** What was changed and is not saved yet, by automation. */
  #edits = $state.raw<Record<string, Edit>>({});
  #runs = $state.raw<Record<string, Run[]>>({});
  #last: Promise<unknown> = Promise.resolve();
  #turn = 0;

  readonly view = $derived(this.#view ?? { you: { owner: false }, may: { change: false }, paused: '' as const, developer: false, all: [], held: [], asked: [], standing: [], names: {} });
  readonly all = $derived(this.view.all.map((one) => laid(one, this.#edits[one.id])));
  one = (id: string | undefined) => this.all.find((one) => one.id === id);
  /** Only to look at: the owner locked it. */
  still = (one: One) => one.locked && !this.view.you.owner;
  runs = (id: string): Run[] | undefined => this.#runs[id];

  /** `quiet`: what is shown stays until the new answer is there. */
  load = async (quiet = false) => {
    const turn = ++this.#turn;
    if (!quiet) this.stage = 'loading';
    try { const view = await get<View>(base); if (turn !== this.#turn) return; name(view.names); this.#view = view; this.stage = 'ready'; }
    catch (cause) { if (turn !== this.#turn) return; if (cause instanceof ApiError && cause.status === 403) this.stage = 'closed'; else if (!quiet) this.stage = 'failed'; }
  };
  /** What waits and when things run changes by itself. For as long as someone looks. */
  watch = () => { const timer = setInterval(() => { if (!document.hidden && this.stage === 'ready') void this.load(true); }, 30_000); return () => clearInterval(timer); };
  /** What one of them did. */
  look = async (id: string) => { try { const runs = await get<Run[]>(`${base}/${id}/runs`); this.#runs = { ...this.#runs, [id]: runs }; } catch { this.#runs = { ...this.#runs, [id]: this.#runs[id] ?? [] }; } };

  /** One after the other, and what is shown is read again after it, also when it did not work. */
  #run<T>(work: () => Promise<T>): Promise<T> {
    const running = this.#last.then(async () => { try { return await work(); } finally { await this.load(true); } });
    this.#last = running.catch(() => {});
    return running;
  }
  /** Says it when it did not work, with a way to try again when that could help. */
  async #does<T>(what: string, work: () => Promise<T>): Promise<T | undefined> {
    const send = () => this.#run(work);
    try { return await send(); } catch (cause) { told.failed(what, cause, refused(cause) ? undefined : send); return undefined; }
  }

  set = (one: One, edit: Edit) => {
    this.#edits = { ...this.#edits, [one.id]: { ...this.#edits[one.id], ...edit } };
    void this.#save(one.id).catch((cause: unknown) => told.failed(one.name, cause, refused(cause) ? undefined : async () => { const now = this.one(one.id); if (!now) return false; this.#edits = { ...this.#edits, [one.id]: { ...edit, ...this.#edits[one.id] } }; await this.#save(one.id); return true; }));
  };
  /** How the steps were before each change, by automation, to go back to. */
  #before = $state.raw<Record<string, Step[][]>>({});
  undoes = (one: One) => !!this.#before[one.id]?.length;
  /** Changes its steps, in the sidebar or on the canvas, and hands back what that made. */
  change = <T>(one: One, does: (steps: Step[]) => T): T => {
    const { steps, came } = changed(one.steps, does);
    this.#before = { ...this.#before, [one.id]: [...(this.#before[one.id] ?? []), one.steps] }; this.looked = undefined;
    this.set(one, { steps });
    return came;
  };
  undo = (one: One) => { const before = this.#before[one.id]; if (!before?.length) return; this.#before = { ...this.#before, [one.id]: before.slice(0, -1) }; this.set(one, { steps: before.at(-1)! }); };
  /** The run whose way is lit on the canvas. */
  looked = $state.raw<{ one: string; run: string }>();

  /** Sends what was changed about one by then. What came before in the same line may have taken it along. */
  async #save(id: string) {
    let sent: Edit | undefined;
    try {
      await this.#run(async () => {
        const now = this.one(id), edit = this.#edits[id];
        if (!now || !edit || halfway(now)) return;
        sent = edit;
        await api(`${base}/${id}`, edit);
      });
    } finally { if (sent) this.#done(id, sent); }
  }
  /** What was sent is no longer on its way. Something newer still is. */
  #done(id: string, sent: Edit) {
    const { [id]: now = {}, ...rest } = this.#edits, left = Object.fromEntries(Object.entries(now).filter(([name, value]) => sent[name as keyof Edit] !== value));
    this.#edits = Object.keys(left).length ? { ...rest, [id]: left } : rest;
  }
  #forget(id: string) { const { [id]: _, ...rest } = this.#edits; this.#edits = rest; }

  /** From nothing, or from something to start with. Hands back which one it is. */
  make = async (from?: (typeof starters)[number]) => (await this.#does('Your automation', () => api<{ id: string }>(base, from ? { name: from.name, icon: from.icon, steps: from.steps() } : {})))?.id;
  copy = async (one: One) => (await this.#does('Your copy', () => api<{ id: string }>(base, { name: `${one.name.slice(0, 55)} copy`, icon: one.icon, steps: ownSteps(one.steps).map(copied) })))?.id;
  drop = (one: One) => this.#does(`Deleting ${one.name}`, async () => { await api(`${base}/${one.id}`, {}, 'DELETE'); this.#forget(one.id); });
  /** As it came with Coast. Turning a task Coast can't do without off brings its usual timing back, and it stays on. */
  reset = (one: One) => this.#does(one.name, async () => {
    if (isTask(one)) await api(`${base}/${one.id}`, { ...(one.needed && { on: false }), steps: one.steps.filter(({ block }) => block !== 'until-quiet') });
    else await api(`${base}/${one.id}/reset`, {});
    this.#forget(one.id); this.#before = { ...this.#before, [one.id]: [] }; this.looked = undefined;
  });
  now = async (one: One) => {
    try {
      const { queued } = await this.#run(() => api<{ queued: number }>(`${base}/${one.id}/run`, {}));
      told.say({ icon: 'check', tone: 'success', title: queued ? `${one.name} started` : `${one.name} was running already` });
    } catch (cause) { told.say({ icon: 'warning', tone: 'danger', title: `${one.name} didn’t start`, line: message(cause) }); }
    void this.look(one.id);
  };
  pause = (on: boolean) => this.#does('The pause', () => api(`${base}/pause`, { on }));

  held = (one: Held, action: 'send' | 'decline' | 'sooner') => this.#does(`Your answer on ${one.title}`, () => api(`${base}/held/${one.id}`, { action }));
  answer = (one: Asked, yes: boolean) => this.#does('Your answer', () => api(`automations/asks/${one.id}`, { way: yes ? 'accept' : 'decline' }));
  /** What someone may ask for, as Seerr has it now. Nothing for who has no account there. */
  quota = (id: string) => get<Quota | null>(`${base}/quota/${id}`);
  setQuota = (one: Stands, to: Partial<Quota['counts']> | null) => this.#does(`What ${one.name} may ask for`, () => api(`${base}/quota/${one.id}`, { to }));
  stand = (one: Stands, level: Level | null) => this.#does(`The standing of ${one.name}`, () => api(`${base}/standing/${one.id}`, { level }));
}
