// What Backstage holds and where it stands. It has no page: it opens in the sidebar, in six parts, and each thing in them is a page of its own there.
// The address of a thing is the one it has always had in emails and notes, so its first word is the area the owner opens or closes for admins.
import type { IconName } from 'coastal';
import { adminAreas, type AdminArea, type AdminLevel } from '#lib/auth/admin-areas.js';

export type PartId = 'now' | 'people' | 'library' | 'playing' | 'messages' | 'upkeep';
export const parts: { id: PartId; label: string; icon: IconName }[] = [
  { id: 'now', label: 'Now', icon: 'broadcast' }, { id: 'people', label: 'People', icon: 'friends' }, { id: 'library', label: 'Library', icon: 'library' },
  { id: 'playing', label: 'Playing', icon: 'play' }, { id: 'messages', label: 'Messages', icon: 'mail' }, { id: 'upkeep', label: 'Upkeep', icon: 'server' },
];
export type Line = {
  /** Its address in Backstage. */
  id: string; part: PartId; label: string; icon: IconName;
  /** What it stands with. */
  with?: string;
  line?: string;
  /** What it sets is kept with the server's own settings, so it takes that area as well. */
  also?: AdminArea;
  /** The setting that says how it is. */
  says?: string;
};
/** What is always there. Services, webhooks, people and automations come with what the server has. */
export const lines: Line[] = [
  { id: 'server/watched', part: 'now', label: 'Watched lately', icon: 'history' },
  { id: 'automations/waiting', part: 'now', label: 'Requests on hold', icon: 'hourglass' },
  { id: 'server/jobs', part: 'now', label: 'Jobs', icon: 'layers' },
  { id: 'people/admins', part: 'people', label: 'What admins get to', icon: 'shield', with: 'Runs the server' },
  { id: 'people/everyone', part: 'people', label: 'All people', icon: 'friends', with: 'Members' },
  { id: 'people/server', part: 'people', label: 'Everyone', icon: 'sliders', with: 'Members' },
  { id: 'people/changes', part: 'people', label: 'What changed', icon: 'list', with: 'Members' },
  { id: 'people/joining', part: 'people', label: 'Joining', icon: 'key', with: 'New people', also: 'server', says: 'register' },
  { id: 'people/invites', part: 'people', label: 'Invites', icon: 'mail', with: 'New people' },
  { id: 'people/invite', part: 'people', label: 'Invite someone', icon: 'plus', with: 'New people' },
  { id: 'people/account', part: 'people', label: 'Make an account', icon: 'user', with: 'New people' },
  { id: 'services/reach', part: 'library', label: 'What may be connected', icon: 'globe', with: 'Connected to', also: 'server' },
  { id: 'services/facts', part: 'library', label: 'Where facts come from', icon: 'info', with: 'Facts and artwork', also: 'server' },
  { id: 'services/worlds', part: 'library', label: 'Worlds', icon: 'orbit', with: 'Facts and artwork', also: 'server', says: 'worlds' },
  { id: 'server/pictures', part: 'library', label: 'Artwork kept here', icon: 'image', with: 'Facts and artwork', says: 'keep-size' },
  { id: 'server/awards', part: 'library', label: 'Award studio', icon: 'trophy', with: 'Facts and artwork', line: 'Eight awards in 3D, on a canvas' },
  { id: 'services/unmatched', part: 'library', label: 'Titles without a match', icon: 'find', with: 'Facts and artwork' },
  { id: 'services/split', part: 'library', label: 'Split shows', icon: 'layers', with: 'Facts and artwork' },
  { id: 'requests/missed', part: 'library', label: 'What members miss', icon: 'heart', with: 'Wanted' },
  { id: 'server/plays', part: 'playing', label: 'Playback', icon: 'play', says: 'bitrate' },
  { id: 'server/vr', part: 'playing', label: 'VRChat', icon: 'gamepad' },
  { id: 'server/write', part: 'messages', label: 'Write to everyone', icon: 'chat', line: 'In Coast, and by email' },
  { id: 'server/mail', part: 'messages', label: 'Mail server', icon: 'mail', line: 'For codes, invites and new devices' },
  { id: 'server/notes', part: 'messages', label: 'Notifications', icon: 'bell', says: 'server-notes' },
  { id: 'server/backup', part: 'upkeep', label: 'Backups', icon: 'save', with: 'The server' },
  { id: 'server/stats', part: 'upkeep', label: 'Stats', icon: 'rising', with: 'The server', says: 'collect' },
  { id: 'server/speed', part: 'upkeep', label: 'Speed test', icon: 'speed', with: 'The server' },
  { id: 'server/log', part: 'upkeep', label: 'Log', icon: 'list', with: 'The server', says: 'level' },
  { id: 'server/develop', part: 'upkeep', label: 'Development', icon: 'lowercase', with: 'The server', says: 'developer' },
  { id: 'automations', part: 'upkeep', label: 'All automations', icon: 'sparkle', with: 'Automations' },
];
export const lineOf = (address: string) => lines.find(({ id }) => id === address);
const isPart = (address: string): address is PartId => parts.some(({ id }) => id === address);

/** What of a part comes with the server, so that part is there for whoever gets to that area. */
const comes: Partial<Record<PartId, AdminArea[]>> = { library: ['services', 'automations'], playing: ['automations'], messages: ['services', 'automations'], upkeep: ['automations'] };
type May = (area: AdminArea) => AdminLevel;
/** Whether whoever looks gets to it. A part is there with the first thing in it, and Now always is, for what happened. */
export function sees(address: string, may: May): boolean {
  if (address === 'now' || address === 'activity') return true;
  const open = (area: string | undefined) => adminAreas.includes(area as AdminArea) && may(area as AdminArea) !== 'hidden';
  const line = ({ id, also }: Line) => open(id.split('/')[0]) && (!also || open(also)), known = lineOf(address);
  if (known) return line(known);
  if (isPart(address)) return lines.some((one) => one.part === address && line(one)) || !!comes[address]?.some(open);
  return open(address.split('/')[0]);
}

/** The part something stands in. `about` says what an automation is about, once that is known. */
export function partOf(address: string, about?: (id: string) => PartId | undefined): PartId {
  if (isPart(address)) return address;
  const known = lineOf(address), [area, id = ''] = address.split('/');
  if (known) return known.part;
  if (area === 'people') return 'people';
  if (area === 'services') return id.startsWith('webhook') ? 'messages' : 'library';
  return address === 'activity' ? 'now' : (area === 'automations' && about?.(id)) || 'upkeep';
}
/** The pages on the way to it, which back leads through. Nothing is the first page. */
export function trailOf(address: string, about?: (id: string) => PartId | undefined): string[] {
  if (!address) return [];
  const part = partOf(address, about), [area, kind, id, deeper] = address.split('/');
  const between = area !== 'people' ? [] : kind === 'server' && id ? ['people/server'] : kind === 'group' && deeper ? [`people/group/${id}`] : deeper ? [`people/person/${id}`] : kind === 'invites' && id ? ['people/invites'] : [];
  const split = area === 'services' && kind === 'split' && id ? ['services/split'] : [];
  return [...new Set([part, ...between, ...split, address])];
}
/** From an address of Coast's, what stands after `/backstage`. What used to be a tab is the part that took its place, and nothing it knows is the first page. */
export function addressOf(path: string[]): string {
  const [area, ...rest] = path.filter(Boolean);
  if (!area) return '';
  if (rest.length) return adminAreas.includes(area as AdminArea) ? [area, ...rest].join('/') : '';
  return { services: 'library', server: 'upkeep', automations: 'automations' }[area] ?? (isPart(area) || area === 'activity' ? area : '');
}
/** What in Backstage is a page: the canvas of an automation, and that of the awards. */
export const canvasOf = (id: string) => `/backstage/automations/${encodeURIComponent(id)}`;
export const AWARDS = 'server/awards';
export const isCanvas = (path: string[]) => path.join('/') === AWARDS || (path[0] === 'automations' && !!path[1] && !lineOf(`automations/${path[1]}`));
