// Which page the hub is on, for the side and for the strip.
import type { SidePage } from 'coastal';
import { titleOf } from '../settings/yours/tabs';
import { personHref } from '../makers/makers';
import type { Hub } from './hub.svelte';

export type HubPageOf = Pick<SidePage, 'id' | 'title' | 'href' | 'named' | 'art' | 'faces' | 'from'>;
export function pageOf(hub: Hub): HubPageOf | undefined {
  if (hub.friend) { const friend = hub.friends.of(hub.friend); return { id: `friends/${hub.friend}`, title: friend?.name ?? '', href: friend && `/profile/${encodeURIComponent(friend.name)}`, named: true }; }
  switch (hub.place) {
    case 'party': { const party = hub.going.page(hub.at[0]!); return party && { id: `party/${party.room.id}`, title: 'Party', named: true, art: party.art, ...hub.going.rowOf(party.room.id) }; }
    case 'person': return hub.someone && { id: `person/${hub.someone.id}`, title: hub.someone.name, href: personHref(hub.someone.id), named: true };
    case 'friends': return { id: 'friends', title: 'Friends' };
    case 'activity': return { id: 'activity', title: 'Activity' };
    case 'backstage': return { id: 'backstage', title: 'Backstage', href: '/backstage' };
    case 'settings': return hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at) } : { id: 'settings', title: 'Settings' };
  }
}
