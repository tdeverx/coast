// Who lives in your home, or in the one an admin looks at, as Coast keeps it. Each change is saved by itself, one after the other, and shows at once.
import { deserialize } from '$app/forms';
import type { HandoverPreview, HomeInvitation, HomeMemberProof, OwnProfile, Profile, ProfileLibrary } from '#lib/auth/home-profile.js';
import { api, ApiError, coastConnectionMessage, message, refreshRouteDependencies } from '#lib/ui/client.js';
import { told } from '../../notes/told';
import { bodyOf, fresh, isInside, idle, changeTo, forget, read, startOf, type Change, type Living, type Lock } from './living';
import { CLAIM, CLAIM_DOOR } from '#lib/interface.js';
import { names } from './names';
import { safe } from './safety.svelte';
import { same, type Sets } from '../sets';

type Answer = { profiles?: Profile[]; own?: OwnProfile[]; libraries?: ProfileLibrary[]; profile?: { id: string }; member?: HomeMemberProof; claim?: string; warning?: string; destination?: string };
/** Coast takes these as a form, the same one the classic interface sends. */
async function send(command: string, fields: Record<string, string> = {}): Promise<Answer> {
  const response = await fetch('/home-profiles?/command', { method: 'POST', body: new URLSearchParams({ command, ...fields }), headers: { accept: 'application/json', 'x-sveltekit-action': 'true' } }).catch(() => { throw new ApiError(coastConnectionMessage, 0); });
  let result: ReturnType<typeof deserialize>;
  try { result = deserialize(await response.text()); } catch { throw new ApiError('Something went wrong. Please try again.', response.status || 502); }
  if (result.type === 'success') return (result.data ?? {}) as Answer;
  const said = result.type === 'failure' ? result.data?.error : undefined;
  throw new ApiError(typeof said === 'string' ? said : 'Something went wrong. Please try again.', 'status' in result && result.status ? result.status : 500);
}

export class Homes {
  #who = '';
  /** `owner`: someone else's home, which an admin looks at. */
  constructor(readonly owner?: string) {}
  #send = (command: string, fields?: Record<string, string>) => send(command, { ...fields, ...(this.owner && { adminOwner: this.owner }) });
  #known = $state.raw<Living>({ profiles: [], own: [], scope: null });
  /** What is on its way, laid over what Coast said last. */
  #going = $state.raw<{ id: string; change: Change }[]>([]);
  #last: Promise<unknown> = Promise.resolve();
  #turn = 0;
  ready = $state(false);
  readonly gives = $derived(!!this.#known.gives);
  busy = $state(false);
  failed = $state('');
  /** What is being done to someone, by their id. */
  doing = $state('');
  readonly profiles = $derived(this.#known.profiles.map((one) => this.#going.reduce((now, { id, change }) => (id === one.id ? change(now) : now), one)));
  readonly own = $derived(this.#known.own);
  readonly scope = $derived(this.#known.scope);
  readonly asked = $derived(this.#known.asked ?? []);
  readonly invited = $derived(this.#known.invited ?? []);
  /** An invitation, whichever side of it you are on. */
  waiting = (id: string) => [...this.asked, ...this.invited].some((one) => one.id === id);
  one = (id: string) => this.profiles.find((one) => one.id === id);
  mine = (id: string) => this.own.find((one) => one.id === id);

  #take(next: Partial<Living>) {
    this.#known = { ...this.#known, ...next };
    if (this.owner) return;
    names.clear();
    for (const { id, name } of this.#known.profiles) names.set(id, name);
    for (const { id, home } of [...this.#known.own, ...this.invited]) names.set(id, `${home}’s home`);
    for (const { id, name } of this.asked) names.set(id, name);
  }
  /** `who` looks. Someone else gets nothing of what was here. */
  read = async (who = this.#who) => {
    if (who !== this.#who) { this.#who = who; this.ready = false; this.libraries = undefined; this.#take({ profiles: [], own: [], scope: null, asked: [], invited: [] }); }
    const turn = ++this.#turn;
    this.busy = true;
    try { const now = await api<Living>(`home-profiles${this.owner ? `?${new URLSearchParams({ owner: this.owner })}` : ''}`, undefined, 'GET'); if (turn === this.#turn) { this.#take(now); this.ready = true; this.failed = ''; } }
    catch (cause) { if (turn === this.#turn) this.failed = message(cause); }
    finally { if (turn === this.#turn) this.busy = false; }
  };

  /** The libraries that can be shared. Jellyfin is asked for these, so only once someone's page is open. */
  libraries = $state.raw<ProfileLibrary[]>();
  looking = $state(false);
  silent = $state('');
  look = async () => {
    if (this.looking) return;
    const who = this.#who;
    this.looking = true; this.silent = '';
    try { const { libraries } = await this.#send('libraries'); if (who === this.#who) this.libraries = libraries ?? []; } catch (cause) { this.silent = message(cause); } finally { this.looking = false; }
  };

  /** One after the other. An answer Coast gave is newer than any reading that was still on its way. */
  #next<T>(run: () => Promise<T>): Promise<T> { const now = this.#last.then(run); this.#last = now.catch(() => {}); return now; }
  async #does(command: string, fields?: Record<string, string>) {
    const answer = await this.#send(command, fields);
    this.#turn += 1; this.busy = false;
    this.#take({ ...(answer.profiles && { profiles: answer.profiles }), ...(answer.own && { own: answer.own }) });
    return answer;
  }
  /** Changes something about a profile without an account. `what` starts the sentence when it did not work. */
  change = async (id: string, what: string, change: Change, lock?: Lock) => {
    const run = () => this.#next(async () => {
      const before = this.#known.profiles.find((one) => one.id === id);
      if (!before) throw new Error('This profile is no longer there.');
      const { warning } = await this.#does('save', { profile: JSON.stringify(bodyOf(before, change(before), lock)) });
      if (warning) told.say({ icon: 'warning', tone: 'warning', title: 'Jellyfin did not hear it yet', line: warning.replace('Coast access was saved. ', '') });
    });
    const going = { id, change };
    this.#going = [...this.#going, going];
    try { await run(); } catch (cause) { told.failed(what, cause, run); } finally { this.#going = this.#going.filter((one) => one !== going); }
  };
  /** Puts a picture on. Throws, because the page where it is picked says it. */
  wear = (id: string, artwork: Profile['artwork']) => this.#next(async () => {
    const before = this.#known.profiles.find((one) => one.id === id);
    if (!before) throw new Error('This profile is no longer there.');
    await this.#does('save', { profile: JSON.stringify(bodyOf(before, { ...before, artwork })) });
  });
  /** Your own part: what they call you when they choose who is watching, and your PIN. `displayName` is the name you have now, which goes along as it is. */
  yourself = async (id: string, displayName: string, what: string, { nickname, lock }: { nickname?: string; lock?: Lock }) => {
    const run = () => this.#next(async () => {
      const here = this.#known.profiles.find((one) => one.id === id), there = this.#known.own.find((one) => one.id === id), one = here ?? there;
      // A profile without an account of its own only has a PIN to say something about.
      if (!one || (!one.account && nickname !== undefined)) throw new Error('This profile is no longer there.');
      await this.#does(here ? 'save' : 'saveOwn', { profile: JSON.stringify({ id, name: one.name, ...(one.account && { account: { displayName, nickname: nickname ?? one.account.nickname } }), ...lock }) });
      await refreshRouteDependencies(['session', 'home-profiles']).catch(() => {});
    });
    try { await run(); } catch (cause) { told.failed(what, cause, run); }
  };

  /** Hands back who it became. These two throw, so the form that asked can say it. */
  add = async (name: string, pin: string) => (await this.#next(() => this.#does('save', { profile: JSON.stringify(fresh(name, pin)) }))).profile!.id;
  verify = async (username: string, password: string) => (await this.#send('verify', { username, password })).member!;
  link = (proof: string, pin: string) => this.#next(() => this.#does('link', { proof, ...(pin && { pin }) }));

  /** Something done to someone once, that only one of can go on. */
  #once = async <T>(id: string, what: string, run: () => Promise<T>): Promise<T | undefined> => {
    if (this.doing) return;
    this.doing = id;
    try { return await this.#next(run); } catch (cause) { told.failed(what, cause); } finally { this.doing = ''; }
  };
  unlink = (id: string) => this.#once(id, 'Taking them out', async () => { await this.#does('unlink', { id }); return true; });
  signOut = (id: string, name: string) => this.#once(id, 'Signing them out', async () => { await this.#does('revokeSessions', { id }); told.say({ icon: 'check', tone: 'success', title: `${name} is signed out` }); });
  sync = (id: string) => this.#once(id, 'Their Jellyfin account', async () => { await this.#does('syncJellyfin', { id }); told.say({ icon: 'check', tone: 'success', title: 'Jellyfin knows what they may do' }); });
  /** Hands back the link, this once. It opens the new way in, also where nobody was before. */
  promote = (id: string, library: boolean) => this.#once(id, 'The link', async () => (await this.#does('promote', { id, library: String(library) })).claim?.replace(`${CLAIM}#`, `${CLAIM_DOOR}#`));
  keep = (id: string) => this.#once(id, 'Taking the link back', async () => { await this.#does('cancelPromotion', { id }); });
  /** What handing a home over would do. Nothing is done yet. */
  handing = (id: string) => this.#once(id, 'Handing over the home', () => api<HandoverPreview>(`home-profiles/handover/${id}`, undefined, 'GET'));
  #hand = <T = Living>(id: string, what: 'offer' | 'accept' | 'end') => this.#next(async () => { const now = await api<Living & T>(`home-profiles/handover/${id}/${what}`, {}); this.#turn += 1; this.busy = false; this.#take(now); return now; });
  /** Both sides say who they are first, and the server moves nobody without that. */
  offer = (id: string) => safe.sure(id, 'Handing over your home', () => this.#hand(id, 'offer'));
  accept = (id: string, done: () => void) => safe.sure(id, 'Taking over the home', async () => {
    const { late } = await this.#hand<{ late: string[] }>(id, 'accept');
    done();
    told.say(late.length ? { icon: 'warning', tone: 'warning', title: 'You look after the home now', line: `Jellyfin did not hear it yet for ${late.join(', ')}` } : { icon: 'home', tone: 'success', title: 'You look after the home now' });
    await refreshRouteDependencies(['session', 'home-profiles']).catch(() => {});
  });
  /** Takes the offer back, or says no to one. */
  end = (id: string) => this.#once(id, 'Your answer', () => this.#hand(id, 'end'));
  #invite = (path: string, body: object = {}) => this.#next(async () => { const now = await api<Living>(`home-profiles/invitation${path}`, body); this.#turn += 1; this.busy = false; this.#take(now); });
  /** Asks a friend in. Throws, for the form that says it itself. */
  ask = (friend: string) => this.#invite('', { friend });
  /** One you were sent: who lives there, and whether you can say yes. */
  invitation = (id: string) => api<HomeInvitation>(`home-profiles/invitation/${id}`, undefined, 'GET');
  /** Says yes. The home can open your account from then on, so you say who you are first. */
  join = (id: string, pin: string, done: () => void) => safe.sure(id, 'Joining the home', async () => {
    const home = this.invited.find((one) => one.id === id)?.home;
    await this.#invite(`/${id}/accept`, { pin });
    done();
    told.say({ icon: 'home', tone: 'success', title: home ? `You are in ${home}’s home now` : 'You are in the home now' });
    await refreshRouteDependencies(['session', 'home-profiles']).catch(() => {});
  });
  #end = async (id: string) => { const now = await api<Living>(`home-profiles/invitation/${id}/end`, {}); this.#turn += 1; this.busy = false; this.#take(now); };
  /** Says no to one, or takes your own back. */
  answerNo = (id: string, done: () => void) => this.#once(id, 'Your answer', async () => { await this.#end(id); done(); });
  /** Out of someone else's home. On a device of that home it goes back to who is watching. */
  leave = (id: string) => this.#once(id, 'Leaving', async () => {
    const { destination } = await this.#does('leave', { id });
    if (destination) { const { stopPlayback } = await import('#lib/playback/client.svelte.js'); await stopPlayback().catch(() => {}); location.replace(destination); }
    else await refreshRouteDependencies(['session', 'home-profiles']).catch(() => {});
    return true;
  });
}
export const homes = new Homes();

/** What Jellyfin holds one profile to, as any page of settings takes it. */
export function insideOf(homes: Homes, id: () => string): Sets {
  const one = () => homes.one(id())!;
  return {
    value: (setting) => read(setting, one()),
    set: (setting, value) => void homes.change(id(), setting.label, changeTo(setting, value)),
    off: (setting) => idle(setting, one()),
    changed: (setting) => !same(read(setting, one()), startOf(setting)),
    back: (setting) => void homes.change(id(), setting.label, forget(setting)),
    of: (settings) => settings.filter(isInside),
    options: (setting) => { if (!('options' in setting)) return; const now = [read(setting, one())].flat().map(String), more = now.filter((value) => !setting.options.some((choice) => choice.value === value)); return more.length ? [...setting.options, ...more.map((value) => ({ value, label: value }))] : undefined; },
  };
}
