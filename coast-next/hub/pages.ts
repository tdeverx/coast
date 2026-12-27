// Which page the hub is on, for the side and for the strip.
import { titleOf } from '../settings/titles';
import type { SidePage } from '../../coastal';
import type { Hub } from './sidebar.svelte';

export type HubPageOf = { id: string; title: string; /** Where the whole of it is. */ href?: string; /** It says itself whose it is. */ named?: boolean } & Pick<SidePage, 'art' | 'faces' | 'from'>;
export function pageOf(hub: Hub): HubPageOf | undefined {
  if (hub.friend) return { id: `friends/${hub.friend}`, title: hub.friends.of(hub.friend)?.name ?? '', href: `#profile-${hub.friend}`, named: true };
  if (hub.feed === 'backstage') return { id: 'backstage/activity', title: 'Backstage activity' };
  switch (hub.place) {
    case 'party': { const party = hub.going.page(hub.at[0]!); return party && { id: `party/${party.party.film}`, title: 'Party', named: true, art: party.art, ...hub.going.rowOf(party.party.film) }; }
    case 'friends': return { id: 'friends', title: 'Friends' };
    case 'backstage': return { id: 'backstage', title: 'Backstage', href: '#backstage' };
    case 'activity': return { id: 'activity', title: 'Activity', href: '#all-activity' };
    case 'settings': return hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at, hub.running.people), named: hub.at[0] === 'profile' && (hub.at.length === 1 || hub.at.at(-1) === 'picture') } : { id: 'settings', title: 'Settings' };
  }
}
