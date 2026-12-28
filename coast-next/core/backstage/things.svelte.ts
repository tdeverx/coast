// Everything Backstage holds, once, sorted into parts. Every way draws the same list, so none of them can leave something out. All made up.
import type { IconName, NoteContent } from '../../../coastal';
import type { Hub } from '../../hub/sidebar.svelte';
import * as pool from '../../row-styles/pool';
import { connected } from '../../settings/services';
import { access, requests, trouble } from '../../settings/server/waits';
import { everything, pick } from '../../people/joining';

export type RoomId = 'now' | 'people' | 'library' | 'playing' | 'messages' | 'upkeep';
export const rooms: { id: RoomId; name: string; icon: IconName }[] = [
  { id: 'now', name: 'Now', icon: 'broadcast' }, { id: 'people', name: 'People', icon: 'friends' }, { id: 'library', name: 'Library', icon: 'library' },
  { id: 'playing', name: 'Playing', icon: 'play' }, { id: 'messages', name: 'Messages', icon: 'mail' }, { id: 'upkeep', name: 'Upkeep', icon: 'server' },
];
export type Thing = {
  id: string; room: RoomId; name: string; icon: IconName;
  /** What it stands with, in a part that has more than a few. */
  with?: string;
  /** How it is, in as few words as say it. */
  says?: string;
  tone?: 'success';
  /** A person, or what someone watches. */
  art?: string; shape?: 'circle' | 'wide';
  /** When it runs next, for what has a time. */
  next?: string;
  /** The groups of settings in it, so a search for one leads here. */
  of?: string[];
};

export type Stream = { id: string; who: string; name: string; art: string; on: string; how: string; mbps: number; where: string; done: number };
export type Hook = { id: string; name: string; to: string; on: boolean; hears: string[] };
/** What the older demo of Backstage does not have yet. */
export class More {
  /** Nobody is watching. */
  quiet = $state(false);
  #streams: Stream[] = pool.wides(0, 3).map((title, i) => ({ id: `stream-${i}`, name: title.name, art: pool.wideOf(title), ...[
    { who: 'devi', on: 'Living room TV', how: 'As it is', mbps: 38, where: 'Away from home', done: 0.4 },
    { who: 'june', on: 'Phone', how: 'Converted to 1080p', mbps: 8, where: 'At home', done: 0.7 },
    { who: 'joss', on: 'Browser', how: 'As it is', mbps: 17, where: 'Away from home', done: 0.15 },
  ][i]! }));
  readonly streams = $derived(this.quiet ? [] : this.#streams);
  earlier = pool.wides(3, 4).map((title, i) => ({ id: `was-${i}`, name: title.name, art: pool.wideOf(title), who: ['Rowan', 'Sol', 'Devi', 'Mira'][i]!, when: ['17:10', '15:32', 'Yesterday', 'Yesterday'][i]! }));
  mail = $state(true);
  hooks = $state<Hook[]>([{ id: 'club', name: 'Film club', to: 'Discord', on: true, hears: ['New titles', 'Requests'] }, { id: 'house', name: 'House', to: 'Home Assistant', on: true, hears: ['What plays'] }]);
  worlds = $state<Record<string, boolean>>(Object.fromEntries(pool.worlds.map(({ name }, i) => [name, i < 2])));
  /** Members who would like to invite someone. */
  wishes = $state([{ id: 'wish', who: 'joss', line: 'A friend from the film club' }]);
}

const count = (many: number, one: string, more = `${one}s`) => `${many || 'No'} ${many === 1 ? one : more}`;

export function thingsOf(hub: Hub, more: More): Thing[] {
  const { running, settings } = hub, { people, automations } = running, now = settings.now;
  const label = (id: string) => { const one = settings.known.find((setting) => setting.id === id); return one?.kind === 'choice' ? one.options.find(({ value }) => value === now[id])?.label : undefined; };
  const on = (about: string) => automations.all.filter((one) => one.about === about), own = automations.all.filter(({ about, by }) => !about && !by);
  const auto = (id: string, room: RoomId, among?: string): Thing => { const one = automations.one(id)!; return { id: `auto/${id}`, room, with: among, name: one.name, icon: one.icon, says: automations.state(one), next: automations.next(one) }; };
  return [
    ...more.streams.map((one): Thing => ({ id: one.id, room: 'now', name: one.name, icon: 'film', art: one.art, shape: 'wide', says: `${people.one(one.who)!.name}, ${one.on}` })),
    { id: 'watching', room: 'now', name: 'Watched lately', icon: 'history', says: `${count(more.streams.length, 'person', 'people')} now` },
    { id: 'activity', room: 'now', name: 'What happened', icon: 'bell', says: `Last at 18:41` },
    ...people.all.map((one): Thing => ({ id: `person/${one.id}`, room: 'people', name: one.name, icon: 'user', art: one.face, shape: 'circle', says: one.role === 'owner' ? 'Owner' : one.role === 'admin' ? 'Admin' : people.group(one.group)!.name })),
    ...people.groups.map((one): Thing => ({ id: `group/${one.id}`, room: 'people', with: 'Groups', name: one.name, icon: 'friends', says: count(people.inside(one.id).length, 'person', 'people') })),
    { id: 'joining', room: 'people', with: 'Joining and admins', name: 'Joining', icon: 'key', says: label('register'), of: ['joining'] },
    { id: 'invites', room: 'people', with: 'Joining and admins', name: 'Invites', icon: 'mail', says: `${pick(running.invites, { ...everything, status: 'open' }).length} open` },
    { id: 'admins', room: 'people', with: 'Joining and admins', name: 'Admins', icon: 'shield', says: people.all.filter(({ role }) => role === 'admin').map(({ name }) => name).join(', ') || 'Nobody' },
    { id: 'changes', room: 'people', with: 'Joining and admins', name: 'What changed', icon: 'list', says: people.did[0]?.when },
    ...connected.map((one): Thing => ({ id: `service/${one.id}`, room: 'library', with: 'Services', name: one.name, icon: one.icon, says: running.services[one.id] ? 'Connected' : 'Not connected', tone: running.services[one.id] ? 'success' : undefined })),
    { id: 'another', room: 'library', with: 'Services', name: 'Another server', icon: 'plus', says: 'Jellyfin or Seerr' },
    { id: 'facts', room: 'library', with: 'Facts and artwork', name: 'Facts', icon: 'info', says: label('facts-details'), of: ['facts'] },
    { id: 'worlds', room: 'library', with: 'Facts and artwork', name: 'Worlds', icon: 'orbit', says: now.worlds ? `${Object.values(more.worlds).filter(Boolean).length} on` : 'Off' },
    { id: 'pictures', room: 'library', with: 'Facts and artwork', name: 'Artwork kept here', icon: 'image', says: `Up to ${now['keep-size']} GB`, of: ['pictures'] },
    { id: 'missed', room: 'library', with: 'Requests', name: 'Looked for', icon: 'search', says: `${running.missed.length} not here` },
    { id: 'held', room: 'library', with: 'Requests', name: 'Requests on hold', icon: 'hourglass', says: `${running.queue.held.length} waiting` },
    ...on('requests').map(({ id }) => auto(id, 'library', 'Requests')),
    { id: 'limits', room: 'playing', name: 'Limits', icon: 'hd', says: `${now.bitrate} Mbps a stream`, of: ['plays'] },
    ...on('playback').map(({ id }) => auto(id, 'playing')),
    { id: 'vr', room: 'playing', name: 'VRChat', icon: 'gamepad', says: now.hevc ? 'With HEVC' : 'Without HEVC', of: ['vr'] },
    { id: 'tell', room: 'messages', name: 'Write to everyone', icon: 'send', says: `${running.told.length} up now` },
    { id: 'mail', room: 'messages', name: 'Email', icon: 'mail', says: more.mail ? 'Works' : 'Not set up', tone: more.mail ? 'success' : undefined },
    { id: 'hooks', room: 'messages', name: 'Webhooks', icon: 'link', says: `${more.hooks.filter(({ on }) => on).length} on` },
    { id: 'notes', room: 'messages', name: 'Notifications', icon: 'bell', says: label('server-notes'), of: ['notes'] },
    { id: 'backup', room: 'upkeep', with: 'Tasks', name: 'Backups', icon: 'save', says: running.saved[0]?.when, next: automations.next(automations.one('backup')!), of: ['backup'] },
    ...on('tasks').filter(({ id }) => id !== 'backup').map(({ id }) => auto(id, 'upkeep', 'Tasks')),
    ...own.map(({ id }) => auto(id, 'upkeep', 'Automations')),
    { id: 'own', room: 'upkeep', with: 'Automations', name: 'New automation', icon: 'plus', says: automations.paused ? 'All paused' : 'Or start from an idea' },
    { id: 'stats', room: 'upkeep', with: 'The server', name: 'Stats', icon: 'rising', says: now.collect ? `Kept ${now['collect-for']} days` : 'Off', of: ['stats'] },
    { id: 'log', room: 'upkeep', with: 'The server', name: 'Log', icon: 'file', says: label('level'), of: ['log'] },
    { id: 'reach', room: 'upkeep', with: 'The server', name: 'Allowed connections', icon: 'globe', says: now.trakt ? 'Trakt, for everyone' : 'Not Trakt', of: ['reach'] },
    { id: 'develop', room: 'upkeep', with: 'The server', name: 'Development', icon: 'lowercase', says: now.developer ? 'On' : 'Off', of: ['develop'] },
  ];
}

/** Everything that wants a yes, a no or a look, in the order it matters. */
export const needs = ({ running }: Hub, more: More): NoteContent[] => [
  ...trouble(running), ...access(running.people), ...requests(running),
  ...more.wishes.map(({ id, who, line }): NoteContent => { const one = running.people.one(who)!, gone = () => { more.wishes = more.wishes.filter((wish) => wish.id !== id); }; return { id, title: `${one.name} wants to invite someone`, line, faces: [{ name: one.name, art: one.face }], actions: [{ text: 'Yes', icon: 'check', tone: 'success', run: gone }, { text: 'No', icon: 'close', tone: 'danger', run: gone }] }; }),
];

/** A part, in the lots its things stand with. */
export const lotsOf = (things: Thing[]) => [...Map.groupBy(things, (one) => one.with ?? '')].map(([name, all]) => ({ name, all }));
/** What Coast did by itself and what went on, the newest first. */
export const earlier = ({ history, running }: Hub): NoteContent[] => [
  ...history.backstage.filter(({ waits }) => !waits).toSorted((a, b) => b.at - a.at).slice(0, 2).map(({ note }) => ({ ...note, actions: undefined, open: undefined, stays: undefined })),
  ...['library', 'queue', 'share', 'backup'].map((id): NoteContent => { const one = running.automations.one(id)!, run = one.runs[0]!; return { id: `ran-${id}`, icon: one.icon, title: `${one.name}: ${run.title}`, line: `${run.line}, ${run.when}` }; }),
];
