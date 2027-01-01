// Which page the hub is on, for the side and for the strip.
import type { SidePage } from 'coastal';
import { profilePath } from '#lib/profile/url.js';
import { titleOf } from '../settings/yours/tabs';
import { runningOf } from '../settings/backstage/running.svelte';
import { personHref } from '../makers/makers';
import { taste } from '../taste/taste.svelte';
import { making } from '../lists/making.svelte';
import { talkId } from '../together/model';
import type { Hub } from './hub.svelte';

/** What a page about requests is called. */
function askedOf({ requests }: Hub, at: string) {
  const [what, id] = at.split(':'), mine = requests.mine?.find((one) => one.id === id), theirs = requests.waits?.people.flatMap((person) => person.requests).find((one) => one.id === id);
  return { ask: requests.only === id ? 'Request' : 'How much?', pick: requests.meant?.items ? 'Pick movies' : 'Pick seasons', change: 'Change', list: 'Your requests', one: mine?.item.title ?? 'Your request', people: 'Requests', answer: theirs?.item.title ?? 'Request', why: 'Say why' }[what!] ?? '';
}

/** What a page about reports is called. One of them goes by its title. */
function reportedOf({ reports }: Hub, at: string) {
  const [what, id = ''] = at.split(':'), one = reports.one(id);
  return { tell: 'What’s wrong?', list: 'Your reports', one: one?.item.title ?? 'Your report', waits: 'Reports', answer: one?.item.title ?? 'Report', find: 'Other subtitles', why: 'Say why' }[what!] ?? '';
}

export type HubPageOf = Pick<SidePage, 'id' | 'title' | 'href' | 'named' | 'art' | 'faces' | 'from'>;
export function pageOf(hub: Hub): HubPageOf | undefined {
  if (hub.friend) { const friend = hub.friends.of(hub.friend); return { id: `friends/${hub.friend}`, title: friend?.name ?? '', href: friend?.page && profilePath(friend.page), named: true }; }
  switch (hub.place) {
    case 'top': return hub.editing ? { id: 'top', title: 'The top of your page' } : undefined;
    case 'talk': {
      const topic = hub.topic;
      if (!topic || (!hub.may().social && topic.view !== 'outside')) return;
      const title = { comments: 'Comments', write: 'Your review', review: 'Review', outside: 'Review', club: 'Comments', chat: topic.title.name }[topic.view];
      return { id: talkId(topic), title, href: topic.title.href, named: topic.view === 'chat' };
    }
    case 'party': { const party = hub.going.page(hub.at[0]!); return party && { id: `party/${party.room.id}`, title: 'Party', named: true, art: party.art, ...hub.going.rowOf(party.room.id) }; }
    case 'person': return hub.someone && { id: `person/${hub.someone.id}`, title: hub.someone.name, href: personHref(hub.someone.id), named: true };
    case 'list': return { id: 'list', title: making.id ? making.name : 'New list', href: making.id && `/lists?view=${making.id}`, named: !!making.id };
    case 'friends': return { id: 'friends', title: 'Friends' };
    // The page that sends a request has the title's name on top.
    case 'requests': { const at = hub.at.at(-1)!; return { id: `requests/${at}`, title: askedOf(hub, at), named: at.startsWith('pick:') || at === `ask:${hub.requests.only}` }; }
    case 'reports': { const at = hub.at.at(-1)!; return { id: `reports/${at}`, title: reportedOf(hub, at) }; }
    case 'taste': { const { about } = taste, at = hub.at.at(-1)!; return about && { id: `taste/${at}`, title: at.startsWith('less:') ? 'Less like this' : about.name, href: about.href }; }
    case 'club': { const at = hub.at.at(-1)!, [what, id = ''] = at.split(':'), club = hub.clubs.of(id); return what !== 'new' && !club ? undefined : { id: `club/${at}`, title: what === 'about' ? club!.name : { new: 'New club', suggest: 'Suggest something', begin: 'Begin something' }[what!] ?? '', href: club && `/clubs/${id}`, named: what === 'about' }; }
    case 'planning': return { id: hub.planning.pageOf(hub.at), title: hub.planning.titleOf(hub.at), named: !hub.planning.asks(hub.at) };
    case 'mix': return !hub.may().mix ? undefined : hub.at.length ? { id: 'mix/add', title: 'Add what you have seen' } : { id: 'mix', title: 'Your mix' };
    case 'activity': return { id: 'activity', title: 'Activity' };
    case 'backstage': { const at = hub.at.at(-1); return hub.feed ? { id: 'backstage/activity', title: 'Backstage activity' } : at ? { id: `backstage/${at}`, title: runningOf(hub).titleOf(at) } : { id: 'backstage', title: 'Backstage' }; }
    case 'settings': return hub.at.length ? { id: ['settings', ...hub.at].join('/'), title: titleOf(hub.at) } : { id: 'settings', title: 'Settings' };
  }
}
