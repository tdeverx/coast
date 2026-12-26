// What stands over a page in your settings, and which tabs are pages of their own and not lists of values.
import { kinds } from '../../card/badges';
import { logins } from '../services';
import { yours } from '../yours';
import { names } from './names';

/** A tab that is a page of its own is there whatever settings it has: `true`. One that is not built yet is not there: `false`. */
export const built = (tab: string): boolean | undefined => (tab === 'account' || tab === 'services' || tab === 'requests' ? true : tab === 'automations' ? false : undefined);

/** What stands over a page in the settings, by how you got there. */
export function titleOf(path: string[]): string {
  const [tab, id] = path;
  if (!id) return yours.find((one) => one.id === tab)?.label ?? 'Settings';
  if (id === 'credits') return 'Credits';
  if (tab === 'account') return path[2] === 'jellyfin' ? 'Jellyfin' : names.get(id) ?? 'Your home';
  if (id === 'mix') return 'Your own mix';
  if (id === 'theme') return path[2] === 'materials' ? 'Materials' : 'Theme';
  return logins.find((one) => one.id === id)?.name ?? kinds.find((one) => one.id === id)?.label ?? 'Settings';
}
