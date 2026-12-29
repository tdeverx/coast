// Everything about reports that the sidebar knows: your own and how far they are, what waits for whoever looks after them, and what was just told and can still be taken back.
import { lasts, type NoteContent } from 'coastal';
import { openStage, type ReportAbout, type ReportEntry, type ReportLinks, type ReportPage } from '#lib/reports/model.js';
import { api, change } from '#lib/ui/client.js';
import { told } from '../notes/told';
import type { Caught } from './telling';

type Fresh = { id: string; ends?: NoteContent['ends'] };
type Telling = { /** Of the chosen part of a show, or the title. */ id: string; about: string; sign: string; words?: string; moment?: number };
type Step = 'join' | 'leave' | 'look' | 'fixed' | 'good' | 'wrong' | 'back' | 'say' | 'no';
// by hand: a conversation is read again while someone looks at it, and the rest once a minute is enough
const CLOSE = 10_000, FAR = 60_000;

export class Reports {
  mine = $state.raw<ReportEntry[]>();
  waits = $state.raw<ReportEntry[]>();
  /** Who a report goes to, by name. Empty when that is you. */
  keeper = $state('');
  failed = $state(false);
  /** Told a moment ago. For as long as `ends` it can be taken back. */
  fresh = $state.raw<Fresh>();
  /** The moment someone caught, and of which title. */
  caught = $state.raw<Caught & { id: string }>();
  /** What there is to say about a title, by the id that was asked with. */
  abouts = $state.raw<Record<string, ReportAbout>>({});
  /** Each one that was opened, as it was read last. One that is gone stays on its page while that leaves. */
  pages = $state.raw<Record<string, ReportPage>>({});
  /** Opened, and not there any more. */
  gone = $state.raw<string[]>([]);
  /** Where to look after one outside of Coast. */
  links = $state.raw<Record<string, ReportLinks>>({});
  #timer?: ReturnType<typeof setTimeout>;

  /** `may` says whether someone can tell, and whether they get to see what others told. */
  constructor(private may: () => { reports: boolean; looks: boolean }) {}

  begin = (id: string, caught?: Caught) => { this.caught = caught && { ...caught, id }; void this.about(id); };
  about = async (id: string) => {
    try { const about = await api<ReportAbout>(`reports/about?id=${id}`, undefined, 'GET'); this.abouts = { ...this.abouts, [id]: about }; this.keeper = about.keeper; this.failed = false; } catch { this.failed = true; }
  };
  read = async () => {
    if (!this.may().reports) return;
    try { const { reports, keeper } = await api<{ reports: ReportEntry[]; keeper: string }>('reports/mine', undefined, 'GET'); this.mine = reports; this.keeper = keeper; this.failed = false; } catch { this.failed = true; }
  };
  readWaits = async () => {
    if (!this.may().looks) return;
    try { this.waits = (await api<{ reports: ReportEntry[] }>('reports/waiting', undefined, 'GET')).reports; this.failed = false; } catch { this.failed = true; }
  };
  open = async (id: string) => {
    try { const page = await api<ReportPage>(`reports/${id}`, undefined, 'GET'); this.pages = { ...this.pages, [id]: page }; this.keeper = page.keeper; this.gone = this.gone.filter((one) => one !== id); }
    catch { if (!this.pages[id]) this.gone = [...this.gone, id]; }
  };
  /** Only Seerr knows some of them, so they come along after. */
  readLinks = async (id: string) => { try { const links = await api<ReportLinks>(`reports/${id}/links`, undefined, 'GET'); this.links = { ...this.links, [id]: links }; } catch { /* Without them there is nowhere else to go. */ } };
  /** Reads them for as long as the page is there: once a minute while the hub can be `seen`, and what is open more often. `at` is the page it is on. Gives back how to stop. */
  watch = (seen: () => boolean, at: () => string | undefined) => {
    void this.read(); void this.readWaits();
    let last = Date.now();
    const clock = setInterval(() => {
      if (document.hidden || !seen()) return;
      const [what, id] = at()?.split(':') ?? [];
      if (id && (what === 'one' || what === 'answer')) void this.open(id);
      if (Date.now() - last < (what ? CLOSE * 2 : FAR)) return;
      last = Date.now();
      void this.read(); void this.readWaits();
    }, CLOSE);
    return () => { clearInterval(clock); clearTimeout(this.#timer); };
  };

  /** Tells it. It stands on top of your own, and for a few seconds it can be taken back. */
  send = async ({ id, about, sign, words, moment }: Telling) => {
    // Told before, and the very same again: then there is nothing new to take back.
    const before = this.mine?.map((one) => one.id) ?? [];
    let made: { id: string; joined: boolean };
    try { made = await change<{ id: string; joined: boolean }>('reports', { id, about, sign, words, moment }); } catch (cause) { told.failed('Your report', cause); return false; }
    clearTimeout(this.#timer);
    const over = lasts.undo * 1000 * 2;
    this.fresh = { id: made.id, ends: before.includes(made.id) ? undefined : { at: performance.now() + over, over } };
    this.#timer = setTimeout(() => { if (this.fresh) this.fresh = { ...this.fresh, ends: undefined }; }, over);
    this.caught = undefined;
    await Promise.all([this.read(), this.readWaits()]);
    return true;
  };
  undo = async () => {
    const { fresh } = this;
    if (!fresh) return;
    clearTimeout(this.#timer); this.fresh = undefined;
    this.mine = this.mine?.filter(({ id }) => id !== fresh.id);
    await this.step(fresh.id, 'leave');
  };
  /** The next thing with one of them. Says whether it worked. */
  step = async (id: string, action: Step, text?: string) => {
    let gone = false;
    try { ({ gone = false } = await change<{ gone?: boolean }>(`reports/${id}`, { action, text })); } catch (cause) { told.failed(action === 'say' ? 'Your message' : 'That change', cause); return false; }
    await Promise.all([this.read(), this.readWaits(), ...(this.pages[id] && !gone ? [this.open(id)] : [])]);
    return true;
  };
  /** You have it too, or no longer say so. `at` is the title you are at, whose list says so then. */
  join = async (one: ReportEntry, at: string) => { if (await this.step(one.id, one.mine ? 'leave' : 'join')) await this.about(at); };
  /** The movie that is there goes, and the same one is asked for again. */
  copy = async (id: string) => {
    try { await change(`reports/${id}/copy`, {}); } catch (cause) { told.failed('Another copy', cause); return; }
    await Promise.all([this.open(id), this.readWaits()]);
  };

  /** One of them, from wherever it is known. */
  one = (id: string): ReportEntry | undefined => this.pages[id] ?? this.mine?.find((entry) => entry.id === id) ?? this.waits?.find((entry) => entry.id === id);
  /** How many still need someone. */
  readonly total = $derived(this.waits?.filter(({ stage }) => openStage(stage)).length ?? 0);
}
