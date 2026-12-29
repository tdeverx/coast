// What stands over a page in your settings, and which tabs are pages of their own and not lists of values.
import { kinds } from '../../card/badges';
import { logins } from '../services';
import { deeper, yours } from '../yours';
import { names } from './names';
import { packs } from './pictures';

const pages = new Set(['profile', 'security', 'services', 'requests', 'about']);
/** A tab that is a page of its own is there whatever settings it has: `true`. One that is not built yet, or not for whoever looks, is not there: `false`. A profile in someone's home never signs in, so it has nothing to secure. */
export const built = (tab: string, managed = false): boolean | undefined => (tab === 'automations' || (managed && (tab === 'security' || tab === 'services')) ? false : pages.has(tab) || undefined);

/** What stands over a page in the settings, by how you got there. */
export function titleOf(path: string[]): string {
  const [tab, id] = path;
  if (!id) return yours.find((one) => one.id === tab)?.label ?? 'Settings';
  if (id === 'credits') return 'Credits';
  if (tab === 'profile') { const at = path.indexOf('picture'); return at > 0 ? packs.find(({ id }) => id === path[at + 1])?.name ?? 'Picture' : path[2] === 'jellyfin' ? 'Jellyfin' : names.get(id) ?? 'Your home'; }
  if (tab === 'security') return ({ passkeys: 'Passkeys', devices: 'Devices', apps: 'Apps' } as Record<string, string>)[id] ?? 'Security';
  if (id === 'taste') return ({ genres: 'Genres', themes: 'Themes', studios: 'Studios', people: 'People' } as Record<string, string>)[path[2] ?? ''] ?? 'Your taste';
  if (deeper[id]) return deeper[id];
  if (id === 'theme') return path[2] === 'materials' ? 'Materials' : 'Theme';
  return logins.find((one) => one.id === id)?.name ?? kinds.find((one) => one.id === id)?.label ?? 'Settings';
}
