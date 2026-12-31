// One service the server is connected to: how its settings read, and what goes to Coast when it is connected or changed.
// Coast takes a service as a whole, the same whole the classic interface sends.
import { tmdbCredential } from '#lib/providers/tmdb/credentials.js';
import type { SourceImpact } from '#lib/collection/source-changes.server.js';
import type { IntegrationSettings } from '#lib/settings/system.server.js';
import type { Choice, Setting, Value } from '../kinds';
import type { Service } from '../services';

export type Instance = IntegrationSettings['providers'][number];
/** One that is still being filled in has no `id`. */
export type Draft = Omit<Instance, 'id'> & { id?: string };
/** What was filled in at each of `asks`. */
export type Written = Record<string, string>;
/** What can change on one. `written` is only what was typed just now: what Coast keeps secret never comes back. */
export type Changes = Partial<Pick<Instance, 'name' | 'baseUrl' | 'lanUrl' | 'subtitleAuthority' | 'allowPrivateNetwork' | 'linkedMediaInstanceId'>> & { written?: Written; /** Takes the key away. */ forget?: boolean };

const providers: Record<string, Instance['provider']> = { comicvine: 'comic-vine' };
/** What Coast calls it. */
export const providerOf = ({ id }: Service) => providers[id] ?? (id as Instance['provider']);
/** Saving it again asks these whether it still works. The others are only asked when a key is new. */
export const checks = (provider: string) => ['jellyfin', 'igdb', 'comic-vine', 'discord'].includes(provider);
const addressed = (provider: string) => provider === 'jellyfin' || provider === 'seerr';
export const blank = (service: Service): Draft => ({ provider: providerOf(service), name: service.name, baseUrl: '', lanUrl: '', subtitleAuthority: 'viewer', managementKeyConfigured: false, configured: false, enabled: true, allowPrivateNetwork: false, linkedMediaInstanceId: null });

function secretsOf(provider: string, written: Written) {
  const said = (id: string) => written[id]?.trim() || undefined, key = said('key');
  if (provider === 'tmdb') return tmdbCredential(key);
  return Object.fromEntries(Object.entries({ clientId: said('client'), [provider === 'igdb' || provider === 'discord' ? 'clientSecret' : 'apiKey']: key }).filter(([, value]) => value));
}
export function bodyOf(one: Draft, { written = {}, forget = false, ...changes }: Changes = {}) {
  const { id, provider, name, baseUrl, lanUrl, subtitleAuthority, allowPrivateNetwork, linkedMediaInstanceId } = { ...one, ...changes }, jellyfin = provider === 'jellyfin';
  return {
    ...secretsOf(provider, written), id, provider, name,
    baseUrl: addressed(provider) ? baseUrl : undefined,
    lanUrl: jellyfin ? lanUrl ?? '' : undefined, subtitleAuthority: jellyfin ? subtitleAuthority : undefined, removeJellyfinKey: jellyfin ? forget : undefined,
    linkedMediaInstanceId: linkedMediaInstanceId || undefined, allowPrivateNetwork,
  };
}

/** Which part of a service a setting is. */
const parts: Record<string, 'allowPrivateNetwork' | 'subtitleAuthority' | 'linkedMediaInstanceId'> = { 'integration.privateNetwork': 'allowPrivateNetwork', 'integration.subtitleSearch': 'subtitleAuthority', 'integration.associatedJellyfin': 'linkedMediaInstanceId' };
export const read = (setting: Setting, one: Draft): Value => one[parts[setting.keeps[0]]] ?? setting.start;
export const write = (setting: Setting, value: Value): Changes => ({ [parts[setting.keeps[0]]]: value });
/** The Jellyfin servers there are, for what goes along with one. */
export const options = (setting: Setting, all: Instance[]): Choice[] | undefined => (parts[setting.keeps[0]] === 'linkedMediaInstanceId' ? all.filter(({ provider }) => provider === 'jellyfin').map(({ id, name }) => ({ value: id, label: name })) : undefined);

/** What to know before a service stops or goes. */
export function warns(provider: string, impact?: SourceImpact) {
  const hit = impact?.accounts.filter(({ removals, unresolved, uncertain }) => removals.length || unresolved.length || uncertain) ?? [], many = hit.reduce((sum, { removals }) => sum + removals.length, 0);
  return [
    provider === 'tmdb' && 'Coast can’t do without TMDB: until it is connected again, everyone only sees the setup page.',
    provider === 'discord' && 'Everyone’s status comes down at Discord, and nobody can sign in with it.',
    hit.length && `The Trakt collection of ${hit.map(({ username }) => username).join(', ')} is made from it. ${many === 1 ? 'One title stays' : many ? `${many} titles stay` : 'What is on Trakt stays'} there until they clean it up.`,
  ].filter(Boolean).join(' ');
}
