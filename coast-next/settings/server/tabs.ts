import { areas, levelOf, type Areas, type Role } from '../../people/access';

/** What whoever looks gets to see. A hidden area is not there at all. */
export const tabsOf = (who: { role: Role; areas: Areas }) => [{ value: 'overview', label: 'Overview', icon: 'home' as const }, ...areas.filter(({ id }) => levelOf(who, id) !== 'hidden').map(({ id, label, icon }) => ({ value: id, label, icon }))];
