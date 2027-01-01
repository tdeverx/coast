// What Backstage holds and where it stands. It has no page: it opens in the sidebar and is built like someone's own settings there. Its first page is what goes on and a row for every part. A few values stand right in their part, and what is a list or a form is a page behind it.
// The address of a thing is the one it has always had in emails and notes, so its first word is the area the owner opens or closes for admins.
import type { IconName } from 'coastal';
import { adminAreas, type AdminArea, type AdminLevel } from '#lib/auth/admin-areas.js';

export type PartId = 'people' | 'requests' | 'services' | 'library' | 'playback' | 'messages' | 'automations' | 'server';
/** In the order they stand, with the names and icons the same things have in someone's own settings. */
export const parts: { id: PartId; label: string; icon: IconName }[] = [
  { id: 'people', label: 'People', icon: 'friends' }, { id: 'requests', label: 'Requests and reports', icon: 'ticket' },
  { id: 'playback', label: 'Playback', icon: 'play' }, { id: 'library', label: 'Library', icon: 'library' }, { id: 'messages', label: 'Messages', icon: 'mail' },
  { id: 'automations', label: 'Automations', icon: 'refresh' }, { id: 'services', label: 'Services', icon: 'link' }, { id: 'server', label: 'System', icon: 'server' },
];
/** How they stand under each other on the first page. */
export const lots: { name: string; parts: PartId[] }[] = [{ name: 'Members', parts: ['people', 'requests'] }, { name: 'Server', parts: ['playback', 'library', 'messages', 'automations', 'services', 'server'] }];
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
  /** No page of its own: its settings stand right in the part, under its name. */
  inside?: true;
};
/** What is always there. Services, webhooks, people and automations come with what the server has. */
export const lines: Line[] = [
  { id: 'people/everyone', part: 'people', label: 'All people', icon: 'friends' },
  { id: 'people/changes', part: 'people', label: 'What changed', icon: 'list' },
  { id: 'people/server', part: 'people', label: 'Everyone', icon: 'sliders' },
  { id: 'people/invite', part: 'people', label: 'Invite someone', icon: 'plus' },
  { id: 'people/invites', part: 'people', label: 'Invites', icon: 'mail' },
  { id: 'people/account', part: 'people', label: 'Make an account', icon: 'user' },
  { id: 'people/joining', part: 'people', label: 'Joining', icon: 'key', also: 'server', inside: true },
  { id: 'people/admins', part: 'people', label: 'What admins get to', icon: 'shield' },
  { id: 'automations/waiting', part: 'requests', label: 'Requests on hold', icon: 'hourglass' },
  { id: 'requests/missed', part: 'requests', label: 'What members miss', icon: 'heart' },
  { id: 'server/plays', part: 'playback', label: 'Streams and subtitles', icon: 'play', inside: true },
  { id: 'server/vr', part: 'playback', label: 'VRChat', icon: 'gamepad', inside: true },
  { id: 'server/watched', part: 'playback', label: 'Watched lately', icon: 'history' },
  { id: 'services/unmatched', part: 'library', label: 'Titles without a match', icon: 'find' },
  { id: 'services/split', part: 'library', label: 'Split shows', icon: 'layers' },
  { id: 'services/worlds', part: 'library', label: 'Worlds', icon: 'orbit', also: 'server', says: 'worlds' },
  { id: 'server/awards', part: 'library', label: 'Award studio', icon: 'trophy', line: 'Eight awards in 3D, on a canvas' },
  { id: 'services/facts', part: 'library', label: 'Where details come from', icon: 'info', also: 'server', inside: true },
  { id: 'server/pictures', part: 'library', label: 'Artwork kept here', icon: 'image', inside: true },
  { id: 'server/write', part: 'messages', label: 'Write to everyone', icon: 'chat', line: 'In Coast, and by email' },
  { id: 'server/mail', part: 'messages', label: 'Mail server', icon: 'mail', line: 'For codes, invites and new devices' },
  { id: 'server/notes', part: 'messages', label: 'Notifications', icon: 'bell', inside: true },
  { id: 'server/jobs', part: 'automations', label: 'Jobs', icon: 'layers', line: 'What failed, waits or goes on' },
  { id: 'services/reach', part: 'services', label: 'What may be connected', icon: 'globe', also: 'server', inside: true },
  { id: 'server/backup', part: 'server', label: 'Backups', icon: 'save' },
  { id: 'server/speed', part: 'server', label: 'Speed test', icon: 'speed' },
  { id: 'server/log', part: 'server', label: 'Log', icon: 'list', inside: true },
  { id: 'server/stats', part: 'server', label: 'Stats', icon: 'rising', inside: true },
  { id: 'server/develop', part: 'server', label: 'Development', icon: 'lowercase', inside: true },
];
export const lineOf = (address: string) => lines.find(({ id }) => id === address);
const isPart = (address: string): address is PartId => parts.some(({ id }) => id === address);

/** What of a part comes with the server, so that part is there for whoever gets to that area. */
const comes: Partial<Record<PartId, AdminArea[]>> = { requests: ['requests', 'automations'], playback: ['automations'], messages: ['services', 'automations'], automations: ['automations'], services: ['services'] };
type May = (area: AdminArea) => AdminLevel;
/** Whether whoever looks gets to it. A part is there with the first thing in it, and what happened always is. */
export function sees(address: string, may: May): boolean {
  if (address === 'activity') return true;
  const open = (area: string | undefined) => adminAreas.includes(area as AdminArea) && may(area as AdminArea) !== 'hidden';
  const line = ({ id, also }: Line) => open(id.split('/')[0]) && (!also || open(also)), known = lineOf(address);
  if (known) return line(known);
  if (isPart(address)) return lines.some((one) => one.part === address && line(one)) || !!comes[address]?.some(open);
  return open(address.split('/')[0]);
}

/** The part something stands in, or none for what the first page leads to. `about` says what an automation is about, once that is known. */
export function partOf(address: string, about?: (id: string) => PartId | undefined): PartId | undefined {
  if (isPart(address)) return address;
  const known = lineOf(address), [area, id = ''] = address.split('/');
  if (known) return known.part;
  if (area === 'services') return id.startsWith('webhook') ? 'messages' : id === 'split' ? 'library' : 'services';
  return area === 'automations' ? about?.(id) ?? 'automations' : isPart(area!) ? area : undefined;
}
/** The pages on the way to it, which back leads through. Nothing is the first page, and what stands right in its part is that part. */
export function trailOf(address: string, about?: (id: string) => PartId | undefined): string[] {
  if (!address) return [];
  const part = partOf(address, about), [area, kind, id, deeper] = address.split('/');
  const between = area !== 'people' ? [] : kind === 'server' && id ? ['people/server'] : kind === 'group' && deeper ? [`people/group/${id}`] : deeper ? [`people/person/${id}`] : kind === 'invites' && id ? ['people/invites'] : [];
  const split = area === 'services' && kind === 'split' && id ? ['services/split'] : [];
  return lineOf(address)?.inside ? [part!] : [...new Set([part ?? [], between, split, address].flat())];
}
/** From an address of Coast's, what stands after `/backstage`. What has another name now is the part that took its place, and nothing it knows is the first page. */
export function addressOf(path: string[]): string {
  const [area, ...rest] = path.filter(Boolean);
  if (!area) return '';
  if (rest.length) return adminAreas.includes(area as AdminArea) ? [area, ...rest].join('/') : '';
  return { playing: 'playback', upkeep: 'server' }[area] ?? (isPart(area) || area === 'activity' ? area : '');
}
/** What in Backstage is a page: the canvas of an automation, and that of the awards. */
export const canvasOf = (id: string) => `/backstage/automations/${encodeURIComponent(id)}`;
export const AWARDS = 'server/awards';
export const isCanvas = (path: string[]) => path.join('/') === AWARDS || (path[0] === 'automations' && !!path[1] && !lineOf(`automations/${path[1]}`));
