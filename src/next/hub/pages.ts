// Which page the hub is on, for the side and for the strip.
import type { SidePage } from 'coastal';
import type { Hub } from './hub.svelte';

export type HubPageOf = Pick<SidePage, 'id' | 'title' | 'href' | 'named'>;
const titles: Record<string, string> = { cards: 'Cards' };
export function pageOf(hub: Hub): HubPageOf | undefined {
  if (hub.friend) { const friend = hub.friends.of(hub.friend); return { id: `friends/${hub.friend}`, title: friend?.name ?? '', href: friend && `/profile/${encodeURIComponent(friend.name)}`, named: true }; }
  switch (hub.place) {
    case 'friends': return { id: 'friends', title: 'Friends' };
    case 'activity': return { id: 'activity', title: 'Activity' };
    case 'settings': return hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titles[hub.at[0]!] ?? 'Settings' } : { id: 'settings', title: 'Settings' };
  }
}
