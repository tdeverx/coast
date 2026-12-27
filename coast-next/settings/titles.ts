import { kinds } from '../card/badges';
import type { People } from '../people/people.svelte';
import { packs } from './pictures';
import { connected, logins } from './services';
import { yours } from './yours';

/** What stands over a page in the settings, by how you got there. `server` for the pages in Backstage. */
export function titleOf(path: string[], people: People, server = false): string {
  const [tab, id, further] = path;
  if (!id) return yours.find((one) => one.id === tab)?.label ?? 'Settings';
  if (id === 'invites') return 'Invites';
  if (further === 'jellyfin') return 'Jellyfin';
  const deep = path.at(-1)!;
  if (tab === 'profile' && path.includes('picture')) return packs.find(({ id }) => id === deep)?.name ?? 'Picture';
  if (tab === 'security') return { passkeys: 'Passkeys', devices: 'Devices', apps: 'Apps' }[id] ?? 'Security';
  if (id === 'credits') return 'Credits';
  if (id === 'material') return further === 'materials' ? 'Materials' : 'Theme';
  if (id === 'said') return 'Subtitles';
  return people.one(id)?.name ?? people.group(id)?.name ?? (server ? connected : logins).find((one) => one.id === id)?.name ?? kinds.find((one) => one.id === id)?.label ?? (id === 'mix' ? 'Your own mix' : 'Automation');
}
