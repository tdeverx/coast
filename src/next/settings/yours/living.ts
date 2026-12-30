// Who lives in your home: how each profile reads, what is sent when something about it changes, and what Jellyfin holds it to.
// Coast keeps all of it the way the classic interface does. Pure, so it can be tested.
import { homeParts, homePartsOf, homeProfileFeatures, type HomePart } from '#lib/features.js';
import { initialManagedAccess, primaryProfile, type HandoverPreview, type HomeAccessScope, type HomeAsked, type HomeInvited, type ManagedProfileAccess, type OwnProfile, type Profile, type ProfileLibrary } from '#lib/auth/home-profile.js';
import { homeJellyfinConfigurationSchema, homeJellyfinPolicySchema } from '#lib/auth/jellyfin-preset.js';
import type { Schedule } from '../../people/hours';
import { jellyfin } from '../jellyfin';
import type { Setting, Value } from '../kinds';
import { same } from '../sets';
import { many as count } from '../../when';

/** What `GET home-profiles` gives. `profiles` is empty while someone else's profile is open on this device, or the home is not theirs to look after. */
export type Living = { profiles: Profile[]; own: OwnProfile[]; scope: HomeAccessScope | null; /** You give access to this server yourself, so there is nobody to ask. */ gives?: boolean; /** Who you asked in and has not answered, and the homes you were asked into. */ asked?: HomeAsked[]; invited?: HomeInvited[] };
export type Who = 'you' | 'linked' | 'profile';
export const whoOf = (one: Pick<Profile, 'id' | 'linkedAccount'>): Who => (one.id === primaryProfile ? 'you' : one.linkedAccount ? 'linked' : 'profile');

/** What it says under a name in the list. */
export function about(one: Profile, now = Date.now()): string | undefined {
  const who = whoOf(one);
  if (who === 'you') return 'You';
  const over = one.access?.expiresAt;
  if (one.access?.adminSuspended) return 'Paused by an admin';
  if (one.access?.suspended) return 'Paused';
  if (over && Date.parse(over) <= now) return 'Their time is up';
  if (one.unavailable) return 'Can’t sign in now';
  if (one.promotion === 'pending') return 'Gets their own account';
  if (one.handover) return 'Can take over your home';
  return who === 'linked' ? 'Has their own account' : undefined;
}

/** Ana. Ana and Theo. Ana, Theo and Wren. */
const listed = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');
/** What handing over a home does, said to whoever gives it or to whoever gets it. Nothing in it is a surprise after. */
export function handsOver({ from, to, profiles, linked, stays, leaves, locked }: HandoverPreview, giving: boolean): string {
  const less = profiles.filter(({ libraries, kept }) => kept < libraries).map(({ name }) => name), many = linked && `${count(linked, 'person', 'people')} with an account`;
  const inside = listed([...profiles.map(({ name }) => name), ...(many ? [many] : [])]);
  return [
    inside ? `${giving ? `${to} looks` : 'You look'} after ${inside} from then on.` : `${giving ? `${to} looks` : 'You look'} after the home from then on.`,
    stays ? `${giving ? 'You stay in it as a profile, and keep your account.' : `${from} stays in it.`}` : giving ? `You leave it, because ${leaves === 'server' ? 'whoever owns the server can’t be in someone else’s home' : leaves === 'pin' ? 'an admin needs a PIN to be in someone else’s home. Set one first to stay' : 'someone with a second step can’t be opened on a shared screen'}. You keep your account.` : `${from} leaves it.`,
    less.length ? `${listed(less)} ${less.length === 1 ? 'loses' : 'lose'} the libraries ${giving ? `${to} doesn’t` : 'you don’t'} have.` : '',
    giving && stays && !locked ? 'Set a PIN first if not everyone there may open your account.' : '',
    'Shared screens have to sign in again.', giving ? `Nothing changes until ${to} says yes, within a week.` : '',
  ].filter(Boolean).join(' ');
}

export const isPin = (text: string) => /^\d{4}$/.test(text);

/** A change to a profile. It is laid over what Coast says by then, so two after each other both stay. */
export type Change = (one: Profile) => Profile;
const accessOf = (one: Profile): ManagedProfileAccess => { const access = one.access ?? initialManagedAccess(); return { ...access, jellyfin: access.jellyfin ?? {}, jellyfinConfiguration: access.jellyfinConfiguration ?? {} }; };
export const inAccess = (change: (access: ManagedProfileAccess) => Partial<ManagedProfileAccess>): Change => (one) => { const access = accessOf(one); return { ...one, access: { ...access, ...change(access) } }; };

/** What Coast is sent. It compares it with what it had to know what Jellyfin has to hear, so the rest goes along as it was. A PIN, a picture and the libraries only go when they are what changed. */
export function bodyOf(before: Profile, after: Profile, lock?: Lock) {
  const { id, name, maximumRating, hideUnrated } = after;
  return { id, name, maximumRating, hideUnrated, access: accessOf(after), ...lock,
    ...(before.artwork?.image === after.artwork?.image ? {} : { artwork: after.artwork?.image ?? null }),
    ...(before.libraries.join() === after.libraries.join() ? {} : { libraries: [...after.libraries] }) };
}
/** A new PIN, or none any more. */
export type Lock = { locked: true; pin: string } | { locked: false };

/** What a new profile starts as: nobody's libraries, so nothing plays before you say what may. */
export const fresh = (name: string, pin: string) => ({ name: name.trim(), locked: !!pin, ...(pin && { pin }), libraries: [], maximumRating: 'none', hideUnrated: false, access: initialManagedAccess() });

type Use = (typeof homeProfileFeatures)[number];
const uses: Record<Use | HomePart, string> = { screen: 'Movies and shows', playback: 'Playing', cardLayouts: 'How cards are laid out', requests: 'Requests', later: 'Later and likes', ratings: 'Ratings', lists: 'Lists', trailers: 'Trailers', taste: 'Taste', friends: 'Friends at home', discover: 'Discover', music: 'Music', reading: 'Reading' };
/** The switch says it itself: an age is about movies and shows. */
const beyondAge: Partial<Record<Use | HomePart, string>> = { music: 'The age limit doesn’t hold songs back', reading: 'The age limit doesn’t hold books or comics back' };
/** Those of the new interface are nothing in a home that is on the classic one. */
const partsIn = (scope: HomeAccessScope | null) => (scope?.features.newInterface === false ? [] : homeParts);
const without = (key: Use | HomePart, scope: HomeAccessScope | null) => key === 'reading' ? scope?.features.book === false && scope.features.comic === false : (key === 'friends' ? scope?.features.social : key === 'taste' ? scope?.features.personalisation : (scope?.features as Record<string, boolean> | undefined)?.[key]) === false;
/** What they may use. Coast keeps apart what they may and what is on: here it is one thing. */
export const usesOf = ({ permissions, preferences, parts }: Pick<ManagedProfileAccess, 'permissions' | 'preferences' | 'parts'>, scope: HomeAccessScope | null): string[] => [
  ...homeProfileFeatures.filter((key) => { const may = permissions[key] ?? (key === 'screen' || key === 'playback'); return may && (preferences[key] ?? may) && !without(key, scope); }),
  ...partsIn(scope).filter((part) => homePartsOf(parts)[part] && !without(part, scope))];
/** `whose`: who looks after the home, when that is not you. */
export const useOptions = (scope: HomeAccessScope | null, whose?: string) => [...homeProfileFeatures, ...partsIn(scope)].map((value) => { const not = without(value, scope); return { value, label: uses[value], disabled: not, line: not ? (whose ? `${whose} can’t use this` : 'You can’t use this yourself') : beyondAge[value] }; });
/** Only what is another now is said anything about. */
export const using = (to: string[], scope: HomeAccessScope | null): Change => inAccess((access) => {
  const now = new Set(usesOf(access, scope)), next = new Set(to);
  const said = <Key extends string>(keys: readonly Key[]) => Object.fromEntries(keys.filter((key) => now.has(key) !== next.has(key)).map((key) => [key, next.has(key)])), on = said(homeProfileFeatures);
  return { permissions: { ...access.permissions, ...on }, preferences: { ...access.preferences, ...on }, parts: { ...access.parts, ...said(partsIn(scope)) } };
});

const serverOf = (id: string) => id.split(':')[0]!;
/** Yours to share, or of `whose` home it is. All of theirs have to be on one server. One they have that is not yours any more is still there to take away. */
export function shelves(all: ProfileLibrary[], theirs: string[], whose?: string) {
  const there = all.filter(({ ownerHasAccess }) => ownerHasAccess), on = theirs[0] && serverOf(theirs[0]);
  return [...there.map(({ id, name }) => ({ value: id, label: name, disabled: !!on && serverOf(id) !== on && !theirs.includes(id) })),
    ...theirs.filter((id) => !there.some((one) => one.id === id)).map((value) => ({ value, label: whose ? `One ${whose} no longer has` : 'One you no longer have', disabled: false }))];
}

export const accountStates: Record<string, string> = { complete: 'Ready', applying: 'Changing', pending: 'Not made yet', creating: 'Being made', configuring: 'Being set up', uncertain: 'Needs an admin' };

/** The day someone's time ends, by the clock here. */
export const dayOf = (at: string | null) => { if (!at) return ''; const end = new Date(at), two = (value: number) => String(value).padStart(2, '0'); return `${end.getFullYear()}-${two(end.getMonth() + 1)}-${two(end.getDate())}`; };
/** To the end of that day, and never longer than your own. */
export function endOf(day: string, most: string | null) {
  if (!day) return null;
  const [year, month, date] = day.split('-').map(Number), end = new Date(year!, month! - 1, date!, 23, 59, 59).getTime();
  return new Date(most ? Math.min(end, Date.parse(most)) : end).toISOString();
}
/** In Mbps, as it is written. Coast keeps bits. */
export const speedOf = (bits?: number) => (bits ? String(bits / 1_000_000) : '');
export const speedTo = (text: string) => (Number(text) > 0 ? Math.round(Number(text) * 1_000_000) : undefined);
export const hoursTo = (value: Schedule[], zone: string): Change => inAccess(({ jellyfin }) => ({ jellyfin: { ...jellyfin, AccessSchedules: value.length ? value : undefined }, jellyfinTimeZone: zone || undefined }));

// What Jellyfin itself holds a profile to. Never more than whoever looks after the home has, so what is not said is as theirs is.
type Kept = Record<string, unknown>;
const policy = Object.keys(homeJellyfinPolicySchema.entries), configuration = Object.keys(homeJellyfinConfigurationSchema.entries);
const placeOf = ({ keeps: [key] }: Setting) => { const [part, name] = key!.split('.'); return { part: part === 'policy' ? 'jellyfin' as const : 'jellyfinConfiguration' as const, name: name! }; };
// Another score for the age, of which 0 is one too, so it can't say here that there is none.
const unsaid = 'MaxParentalSubRating';
const there = (setting: Setting) => { const { part, name } = placeOf(setting); return name !== unsaid && (part === 'jellyfin' ? policy : configuration).includes(name); };
/** Only what can be said about a profile in a home. */
export const inside = jellyfin.map((group) => ({ ...group, settings: group.settings.filter(there) })).filter(({ settings }) => settings.length);
export const isInside = there;
/** These start off for a profile, where Jellyfin itself would have them on. */
const starts: Record<string, Value> = { EnableContentDownloading: false, EnableSyncTranscoding: false, EnableLiveTvAccess: false, IsHidden: true, SyncPlayAccess: 'None' };
export const startOf = (setting: Setting): Value => starts[setting.id] ?? setting.start;
// Jellyfin calls a language by three letters.
const spoken: Record<string, string> = { en: 'eng', de: 'ger', fr: 'fre', es: 'spa', nl: 'dut', ja: 'jpn' }, also: Record<string, string> = { deu: 'de', fra: 'fr', nld: 'nl' };
const isLanguage = ({ id }: Setting) => id.endsWith('LanguagePreference');

export function read(setting: Setting, one: Profile): Value {
  const { part, name } = placeOf(setting), now = (accessOf(one)[part] as Kept)[name];
  if (now === undefined || now === null) return startOf(setting);
  if (isLanguage(setting)) return Object.entries(spoken).find(([, three]) => three === now)?.[0] ?? also[now as string] ?? (now as string);
  return setting.kind === 'words' && Array.isArray(now) ? now.join(', ') : (now as Value);
}
export const changeTo = (setting: Setting, value: Value): Change => inAccess((access) => {
  const { part, name } = placeOf(setting), { [name]: _, ...rest } = access[part] as Kept;
  // How someone starts out is only changed in Jellyfin when it is said, so that is kept also when it is the usual.
  if (part === 'jellyfin' && same(value, startOf(setting))) return { [part]: rest };
  const kept = isLanguage(setting) ? (value === 'auto' ? null : spoken[value as string] ?? value) : setting.kind === 'words' ? String(value).split(',').map((word) => word.trim()).filter(Boolean) : value;
  return { [part]: Array.isArray(kept) && !kept.length ? rest : { ...rest, [name]: kept } };
});
export const forget = (setting: Setting): Change => inAccess((access) => { const { part, name } = placeOf(setting), { [name]: _, ...rest } = access[part] as Kept; return { [part]: rest }; });
/** A list of some means nothing while it is all of them, and channels mean nothing without Live TV. */
export function idle({ id }: Setting, one: Profile) {
  const { jellyfin } = accessOf(one), tv = jellyfin.EnableLiveTvAccess === true;
  if (id === 'EnabledDevices') return jellyfin.EnableAllDevices !== false;
  if (id === 'EnabledChannels') return !tv || jellyfin.EnableAllChannels !== false;
  return !tv && ['EnableLiveTvManagement', 'EnableAllChannels', 'BlockedChannels'].includes(id);
}
