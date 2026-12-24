// Which page the hub is on, for the side and for the strip.
import { titleOf } from '../settings/titles';
import type { Hub } from './sidebar.svelte';

export type HubPageOf = { id: string; title: string; /** Where the whole of it is. */ href?: string };
export function pageOf(hub: Hub): HubPageOf | undefined {
  if (hub.friend) return { id: `friends/${hub.friend}`, title: hub.friends.of(hub.friend)?.name ?? '', href: `#profile-${hub.friend}` };
  if (hub.feed === 'backstage') return { id: 'backstage/activity', title: 'Backstage activity' };
  switch (hub.place) {
    case 'friends': return { id: 'friends', title: 'Friends' };
    case 'backstage': return { id: 'backstage', title: 'Backstage', href: '#backstage' };
    case 'activity': return { id: 'activity', title: 'Activity', href: '#all-activity' };
    case 'settings': return hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at, hub.running.people) } : { id: 'settings', title: 'Settings' };
    case 'party': return { id: `party/${hub.at[0]}`, title: 'Party' };
    case 'requests': return { id: 'requests', title: 'Requests' };
  }
}
