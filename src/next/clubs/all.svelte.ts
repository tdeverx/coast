// The clubs someone is in, for Friends, for the page of each and for what opens in the sidebar. All of them read the same one, so what is done in one is so in the next.
import type { ClubCommand, ClubPage, Clubs as Answer, ClubTile, Near, NewClub } from '#lib/clubs/model.js';
import type { PlannedParty } from '#lib/planning/parties.js';
import { api, ApiError, change } from '#lib/ui/client.js';
import { told } from '../notes/told';
import type { Planning } from '../planning/planning.svelte';
import { Adding } from './adding.svelte';

/** The pages it has in the sidebar. All but a new one say which club: `about:` and its id. */
export type ClubPlace = 'new' | 'about' | 'suggest' | 'begin';

export class Clubs {
  all = $state.raw<Answer>();
  failed = $state(false);
  busy = $state(false);
  /** By id, those that were opened. */
  #pages = $state.raw<Record<string, ClubPage>>({});
  /** How far back each was read. */
  #far = new Map<string, number>();
  #reading?: AbortController;
  /** What is picked for a new one, or to suggest. */
  adding = $state.raw<Adding>();

  /** `go` opens one of its pages in the sidebar. `ongone`: you are not in it any more. */
  constructor(readonly can: () => boolean, private planning: () => Planning, private go: (at: string) => void, private ongone: (id: string) => void) {}

  page = (id: string): ClubPage | undefined => this.#pages[id];
  of = (id: string): ClubTile | undefined => this.#pages[id] ?? this.all?.clubs.find((one) => one.id === id);

  read = async () => {
    if (!this.can()) return;
    this.#reading?.abort();
    const { signal } = (this.#reading = new AbortController());
    try { const all = await api<Answer>('clubs', undefined, 'GET', { signal }); if (signal.aborted) return; this.all = all; this.failed = false; } catch { if (!signal.aborted) this.failed = true; }
  };
  /** All of one. Throws what went wrong, for a page that has nothing else to show. */
  look = async (id: string, signal?: AbortSignal, pages = this.#far.get(id) ?? 1) => {
    const page = await api<ClubPage>(`clubs/${id}?pages=${pages}`, undefined, 'GET', { signal });
    if (signal?.aborted) return page;
    this.#far.set(id, pages); this.#take(page);
    return page;
  };
  /** Further back into what it finished. */
  earlier = async (id: string) => { try { await this.look(id, undefined, (this.#far.get(id) ?? 1) + 1); } catch (cause) { told.failed('What came before', cause); } };
  #take(page: ClubPage) {
    this.#pages = { ...this.#pages, [page.id]: page };
    if (!this.all) return;
    const { clubs, asks } = this.all, there = clubs.some(({ id }) => id === page.id);
    this.all = { clubs: there ? clubs.map((one) => (one.id === page.id ? page : one)) : [page, ...clubs], asks: asks.filter(({ id }) => id !== page.id) };
  }
  #lose(id: string) {
    const { [id]: _, ...rest } = this.#pages;
    this.#pages = rest;
    if (this.all) this.all = { clubs: this.all.clubs.filter((one) => one.id !== id), asks: this.all.asks.filter((one) => one.id !== id) };
    this.ongone(id);
  }

  /** Tells the server, and shows at once what became of the club. `what` starts the sentence when it did not work. */
  tell = async (id: string, command: ClubCommand, what = 'That') => {
    this.busy = true;
    try {
      const after = await change<ClubPage | { gone: true }>(`clubs/${id}`, command);
      if ('gone' in after) this.#lose(id);
      else if ((this.#far.get(id) ?? 1) > 1) await this.look(id);
      else this.#take(after);
      // Who leaves or joins is asked to other evenings.
      if (command.action === 'answer' || command.action === 'leave' || command.action === 'end') void this.planning().read();
      return after;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404 && command.action !== 'answer') void this.look(id).catch(() => this.#lose(id));
      told.failed(what, cause);
    } finally { this.busy = false; }
  };
  /** A friend of a friend, by their username. Throws why there is none. */
  near = (name: string) => api<Near>(`clubs/near?${new URLSearchParams({ name })}`, undefined, 'GET');
  /** It is there as soon as it has a name. Who is asked comes in once they say so. */
  start = async (wanted: NewClub) => {
    this.busy = true;
    try { const page = await change<ClubPage>('clubs', wanted); this.#take(page); return page; } catch (cause) { told.failed('Your club', cause); } finally { this.busy = false; }
  };
  /** What was said in the group chat is read. */
  seen = (id: string) => { if (this.of(id)?.fresh) void this.tell(id, { action: 'read' }, 'The group chat'); };

  /** One of its pages in the sidebar. */
  open = (what: ClubPlace, id?: string) => {
    if (what === 'new' || what === 'suggest' || what === 'begin') this.adding = new Adding(what, id);
    this.go(id ? `${what}:${id}` : what);
  };

  /** When it meets, the first one first. One that is still being chosen stands where its first moment is. */
  nights = (id: string): PlannedParty[] => {
    const at = ({ startsAt, slots }: PlannedParty) => startsAt ?? slots[0] ?? '';
    return this.planning().can ? this.planning().parties.filter(({ club }) => club?.id === id).sort((one, other) => at(one).localeCompare(at(other))) : [];
  };
}
