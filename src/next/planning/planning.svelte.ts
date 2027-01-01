// The parties that are planned, your own and those you are asked to, and the one you are planning right now.
import type { Face, NoteContent } from 'coastal';
import { api, change } from '#lib/ui/client.js';
import { syncedCommand, syncedPlayer, updatePartySettings } from '#lib/playback/synced/client.svelte.js';
import { manySays, most, type PartyChoices, type PlannedParty } from '#lib/planning/parties.js';
import { told } from '../notes/told';
import { plays } from '../plays.svelte';
import { shownOf } from '../titles';
import { Draft, isStep, type Step } from './draft.svelte';
import { amid, says } from './moments';
import type { Begins } from './opening';

type Friend = PartyChoices['friends'][number];
export const faceOf = ({ name, avatar }: Pick<Friend, 'name' | 'avatar'>): Face => ({ name, art: avatar ?? undefined });
export const and = (names: string[]) => (names.length < 3 ? names.join(' and ') : `${names[0]} and ${names.length - 1} others`);
/** What stands under a friend who can't play all of it. */
export const lacksOf = (lacks: string[] | undefined, titles: string[]) => { const some = titles.filter((id) => lacks?.includes(id)).length; return !some ? undefined : some === titles.length ? 'Can’t play' : `Can’t play ${some} of ${titles.length}`; };
/** Whose picture the ticket has. */
export const coverOf = ({ titles, look }: Pick<PlannedParty, 'titles' | 'look'>) => titles.find(({ id }) => id === look) ?? titles[0];
export const breakSays = (minutes: number) => (minutes ? `${minutes} min break` : 'No break');
export const whatOf = ({ titles }: Pick<PlannedParty, 'titles'>) => (titles.length > 1 ? manySays(titles) : titles[0] ? shownOf(titles[0], true).name : 'A party');
export const nameOf = (party: Pick<PlannedParty, 'name' | 'titles'>) => party.name ?? whatOf(party);
export const whenOf = ({ startsAt, slots }: Pick<PlannedParty, 'startsAt' | 'slots'>) => (startsAt ? says(startsAt) : `${slots.length} times to choose`);
// by hand: someone who looks at a party that waits for answers should not wait for them, and else it is as often as the hub looks at everything
const CLOSE = 10_000, FAR = 60_000;

export class Planning {
  parties = $state.raw<PlannedParty[]>([]);
  draft = $state.raw<Draft>();
  friends = $state.raw<Friend[]>();
  /** On the lists of whoever is picked, or what was looked for. */
  shared = $state.raw<PartyChoices>();
  found = $state.raw<PartyChoices>();
  yours = $state.raw<PartyChoices['titles']>([]);
  /** On the lists of all friends, so that it shows who wants what is on. */
  theirs = $state.raw<PartyChoices>();
  failed = $state(false);
  busy = $state(false);
  /** What someone who is asked can make, before they say so. */
  makes = $state.raw<Record<string, string[]>>({});
  /** The last one that went away, still known for its page as that leaves. */
  #gone = $state.raw<PlannedParty>();
  #reading?: AbortController;

  constructor(private may: () => { parties: boolean; planning: boolean }, private me: () => string | undefined, private go: (...at: string[]) => void, /** One is over, was called off, or you said no. */ private ongone: (id: string) => void) {}
  /** For a party you are asked to: who you could bring, and what is on your own list. */
  around = $state.raw<{ of: string } & PartyChoices>();
  readonly can = $derived.by(() => { const { parties, planning } = this.may(); return parties && planning; });
  of = (id: string) => this.parties.find((one) => one.id === id) ?? (this.#gone?.id === id ? this.#gone : undefined);
  /** A friend by their id, also one who is asked already and is no friend anymore. */
  named = (id: string): Friend | undefined => this.friends?.find((one) => one.id === id) ?? this.draft?.of?.asked.find((one) => one.id === id);
  mine = ({ host }: PlannedParty) => host.id === this.me();
  own = ({ asked }: PlannedParty) => asked.find(({ id }) => id === this.me());
  /** What you can make out of the times there are now: what you picked here, else what you said. The host may have taken some away since. */
  made = (party: PlannedParty) => this.makes[party.id]?.filter((slot) => party.slots.includes(slot)) ?? this.own(party)?.slots ?? [];

  /** What someone goes to: their own, and what they said yes to. */
  readonly going = $derived(this.can ? this.parties.filter((party) => this.mine(party) || this.own(party)?.answer === 'yes') : []);

  /** An evening of a club stays known after a no, for the page of the club. Everywhere else it is off the list. */
  readonly open = $derived(this.parties.filter((party) => !party.club || this.own(party)?.answer !== 'no'));

  read = async () => {
    if (!this.can) return;
    this.#reading?.abort();
    const { signal } = (this.#reading = new AbortController());
    try { const all = await api<PlannedParty[]>('planning/parties', undefined, 'GET', { signal }); if (!signal.aborted) this.#take(all); } catch { /* What was known stays, and it is asked again. */ }
  };
  #take(all: PlannedParty[]) {
    const over = this.parties.filter(({ id }) => !all.some((one) => one.id === id));
    if (over.length) this.#gone = over.at(-1);
    this.parties = all;
    for (const { id } of over) this.ongone(id);
  }
  watch = (seen: () => boolean, near: () => boolean) => {
    void this.read();
    let last = Date.now();
    const clock = setInterval(() => { if (document.hidden || !seen() || Date.now() - last < (near() ? CLOSE : FAR)) return; last = Date.now(); void this.read(); }, CLOSE);
    return () => { clearInterval(clock); this.#reading?.abort(); };
  };

  // The one that is being planned.

  /** Begins one, with what is known where it was started. Without anything, one that was left half way goes on. */
  begin = (begins: Begins = {}) => {
    if (begins.titles?.length || begins.friends?.length || begins.club || !this.draft || this.draft.of) { this.draft = new Draft(begins); this.shared = this.found = this.theirs = undefined; this.yours = []; }
    this.go('how');
  };
  alter = (party: PlannedParty) => { this.draft = new Draft({ of: party }); this.shared = this.found = this.theirs = undefined; this.yours = []; this.go(`party:${party.id}`, 'how'); };
  /** What there is to choose from, for whoever is picked. `query` looks through everything that can be watched, heard or read together. `club`: whose evening it is, so everyone in it can be asked. */
  look = async (who: string[], query: string, signal: AbortSignal, club = this.draft?.club?.id) => {
    const asks = new URLSearchParams([...(club ? [['club', club]] : []), ...who.map((id) => ['friend', id]), ...(query ? [['q', query]] : [])]);
    try {
      const all = await api<PartyChoices>(`planning/choices?${asks}`, undefined, 'GET', { signal });
      if (signal.aborted) return;
      this.friends = all.friends; this.failed = false;
      // A club brings everyone in it along, also who has parties or planning turned off. They can’t be asked, and there is nothing to take them out with.
      const { draft } = this;
      if (club && draft?.club?.id === club && !draft.of && draft.who.some((id) => !this.named(id))) draft.who = draft.who.filter((id) => this.named(id));
      if (query) this.found = all; else this.shared = all;
    } catch { if (!signal.aborted) this.failed = true; }
  };
  /** By friend, which of the titles that were asked about they have no copy of. */
  lacks = $state.raw<Record<string, string[]>>({});
  misses = async (titles: string[], signal: AbortSignal) => {
    if (!titles.length) { this.lacks = {}; return; }
    try { const lacks = await api<Record<string, string[]>>(`planning/lacks?${new URLSearchParams(titles.map((id) => ['title', id]))}`, undefined, 'GET', { signal }); if (!signal.aborted) this.lacks = lacks; } catch { /* Then nothing is said about it. */ }
  };
  /** Your own list, for while friends are picked. */
  mines = async (signal: AbortSignal) => {
    try { const given = await api<PartyChoices>('planning/choices', undefined, 'GET', { signal }); if (!signal.aborted) this.yours = given.titles; } catch { /* Theirs are there, and so is the search. */ }
  };
  /** What friends want, whoever they are, and who has it on their list. */
  hints = async (signal: AbortSignal) => {
    const all = this.friends?.slice(0, most.asked) ?? [];
    if (!all.length) return;
    try { const given = await api<PartyChoices>(`planning/choices?${new URLSearchParams([...(this.draft?.club ? [['club', this.draft.club.id]] : []), ...all.map(({ id }) => ['friend', id])])}`, undefined, 'GET', { signal }); if (!signal.aborted) this.theirs = given; } catch { /* Your own list is there, and that is enough. */ }
  };
  joins = async (party: string, signal: AbortSignal) => {
    try { const all = await api<PartyChoices>(`planning/choices?party=${party}`, undefined, 'GET', { signal }); if (!signal.aborted) this.around = { of: party, ...all }; } catch { /* The party itself is there, and it is asked again the next time. */ }
  };
  /** Everyone hears of it. */
  ask = async () => {
    const { draft } = this;
    if (!draft || this.busy) return;
    const party = await this.#say(draft.of ? `planning/parties/${draft.of.id}` : 'planning/parties', draft.of ? { action: 'change', plan: draft.body } : draft.body, draft.of ? 'That change' : 'Asking them');
    if (!party) return;
    this.draft = undefined; this.go(`party:${party.id}`);
  };

  // One that is.

  /** Tells the server, and shows at once what became of the party. */
  #say = async (path: string, body: unknown, what: string) => {
    this.busy = true;
    try {
      const party = await change<PlannedParty | { gone: true }>(path, body);
      this.#reading?.abort();
      if ('gone' in party) { this.#take(this.parties.filter(({ id }) => !path.endsWith(id))); return; }
      this.#take([...this.parties.filter(({ id }) => id !== party.id), party]);
      return party;
    } catch (cause) { told.failed(what, cause); void this.read(); } finally { this.busy = false; }
  };
  tell = (party: PlannedParty, body: { action: string } & Record<string, unknown>, what = 'That') => this.#say(`planning/parties/${party.id}`, body, what);
  /** Puts one on, and everyone who did not say no gets a seat in it. After the last one the plan is done. */
  start = async (party: PlannedParty, at: number, invite: (friend: string) => Promise<unknown>, inside: (friend: string) => boolean) => {
    const title = party.titles[at];
    if (!title) return;
    const before = syncedPlayer.room?.id;
    // What went wrong is said there. The plan stays, so it can be started again.
    if (await plays.title(title) === false) return;
    for (const { id, answer } of party.asked) if (answer !== 'no' && !inside(id)) await invite(id);
    // What the host changed since the first one stays.
    const { room } = syncedPlayer;
    if (room && room.hostId === this.me() && (!at || room.id !== before)) {
      const { control, bring, ready, waits, drops } = party.lets;
      await updatePartySettings({ playback: control ? 'everyone' : 'host', invitations: bring ? 'everyone' : 'host', readyCheck: ready, hostDisconnect: drops });
      if (waits !== (syncedPlayer.room?.bufferingPolicy === 'together')) await syncedCommand('policy', { policy: waits ? 'together' : 'catch-up' });
    }
    if (at < party.titles.length - 1) return;
    try { await change(`planning/${party.id}/complete`, {}); } catch { /* It goes away by itself later. */ }
    void this.read();
  };
  /** The same from the note that says it is about to begin. An older plan has no page here, so it opens on its own. */
  begun = async (id: string, invite: (friend: string) => Promise<unknown>, inside: (friend: string) => boolean) => {
    if (!this.of(id)) await this.read();
    const party = this.of(id);
    if (!party || !this.mine(party)) return false;
    await this.start(party, 0, invite, inside);
  };

  /** Which of its pages the hub is on: one of the steps of a new one, or `party:` with its id. */
  pageOf = (at: string[]) => `planning/${at.at(-1)}`;
  /** Only an invitation has its title on it: it says who asks. */
  titleOf = (at: string[]) => { const last = at.at(-1)!, party = isStep(last) ? undefined : this.of(last.split(':')[1]!); return !party ? 'Plan a party' : this.mine(party) ? nameOf(party) : `${party.host.name} asks you along`; };
  asks = (at: string[]) => { const last = at.at(-1)!, party = isStep(last) ? undefined : this.of(last.split(':')[1]!); return !!party && !this.mine(party); };

  /** Large once it is yours or you said yes, small while you are asked. */
  readonly rows = $derived.by((): NoteContent[] => (this.can ? this.open.map((party) => this.#row(party)) : []));
  /** The way to a new one. */
  readonly another = $derived.by((): NoteContent[] => (!this.can ? [] : [{ id: 'plan', icon: 'party', title: 'Plan a party', line: this.draft && !this.draft.of && !this.draft.blank ? 'Where you left off' : undefined, open: () => this.begin() }]));
  #row(party: PlannedParty): NoteContent {
    const { id, host, asked, slots } = party, own = this.own(party), open = () => this.go(`party:${id}`), cover = coverOf(party), art = cover ? shownOf(cover, true).wide || undefined : undefined, base = { id: `planned-${id}`, title: nameOf(party), art, open };
    if (own && own.answer !== 'yes') return { ...base, line: slots.length ? `${host.name} asks when you can` : `${party.club?.name ?? host.name}, ${amid(says(party.startsAt!))}`, faces: [faceOf(host)],
      actions: [...(slots.length ? [{ text: 'When?', run: open }] : [{ text: 'I’m in', tone: 'success' as const, run: () => void this.tell(party, { action: 'answer', answer: 'yes' }) }]), { text: 'Can’t go', icon: 'close', tone: 'danger', run: () => void this.tell(party, { action: 'answer', answer: 'no' }) }] };
    const wish = asked.find((one) => one.wish), comes = asked.filter(({ answer }) => answer === 'yes');
    return { ...base, big: true, line: this.mine(party) && wish ? `${wish.name} asks for another time` : whenOf(party), faces: [...(own ? [host] : []), ...(comes.length ? comes : asked)].filter((one) => one.id !== this.me()).map(faceOf) };
  }
}
export type { Step };
