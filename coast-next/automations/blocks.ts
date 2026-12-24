// What an automation can be made of. Every block is here once: what it is called, what can be set, what it hands on and what it needs.
// From "Building your own: the blocks" in the list of ideas for automations. Nothing here runs yet, so this only says what there is.
import type { IconName } from '../../coastal';

type Choice = { value: string; label: string };
type Kind =
  | { kind: 'number'; note?: string; min?: number; max?: number; start: string }
  | { kind: 'choice'; options: Choice[]; start: string }
  | { kind: 'several'; options: Choice[]; start: string[]; empty: string; all?: string }
  | { kind: 'time' | 'text'; start: string }
  | { kind: 'switch'; start: boolean };
export type Value = string | string[] | boolean;
export type Option = Kind & { id: string; label: string; icon: IconName };
/** What a block can be about. It hands these on, and the ones after it can only use what they were handed. */
export type About = 'title' | 'person' | 'request';
export type Block = {
  id: string;
  /** The five things a block can be. */
  as: 'When' | 'Only if' | 'Wait' | 'Ask' | 'Then';
  label: string;
  icon: IconName;
  gives?: About[];
  needs?: About;
  options?: Option[];
  /** More than one way on. */
  ways?: Choice[];
  /** About other people or the server, so never for a member. */
  admin?: true;
  /** Cannot be undone, so somebody has to be asked before it. */
  final?: true;
};

const list = (...labels: string[]): Choice[] => labels.map((label) => ({ value: label.toLowerCase().replaceAll(' ', '-'), label }));
const yes: Choice[] = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'Otherwise' }];
const days = (id: string, label: string, start: string, icon: IconName = 'clock'): Option => ({ id, label, icon, kind: 'number', note: 'days', min: 1, max: 365, start });
const kinds: Option = { id: 'kinds', label: 'Kind', icon: 'film', kind: 'several', options: list('Films', 'Series', 'Music', 'Books'), start: [], empty: 'Everything' };
const whose: Option = { id: 'whose', label: 'Whose', icon: 'friends', kind: 'choice', options: list('Everyone', 'Members', 'Managed profiles'), start: 'everyone' };

export const blocks: Block[] = [
  { id: 'request', as: 'When', label: 'A request comes in', icon: 'ticket', gives: ['request', 'title', 'person'], admin: true, options: [whose, kinds] },
  { id: 'playable', as: 'When', label: 'A title can be played', icon: 'play', gives: ['title'], options: [kinds, { id: 'mine', label: 'Only what I follow', icon: 'bookmark', kind: 'switch', start: true }] },
  { id: 'watched', as: 'When', label: 'Something is watched', icon: 'eye', gives: ['title', 'person'], options: [kinds] },
  { id: 'quiet', as: 'When', label: 'A request stays unwatched', icon: 'eyeOff', gives: ['request', 'title', 'person'], admin: true, options: [days('days', 'For', '30'), kinds] },
  { id: 'time', as: 'When', label: 'At a set time', icon: 'calendar', options: [{ id: 'often', label: 'Every', icon: 'calendar', kind: 'choice', options: list('Day', 'Friday', 'Weekend', 'Month'), start: 'friday' }, { id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '17:00' }] },
  { id: 'person', as: 'When', label: 'For each person, daily', icon: 'friends', gives: ['person'], admin: true, options: [whose] },
  { id: 'access', as: 'When', label: 'Someone asks for more', icon: 'key', gives: ['person'], admin: true, options: [{ id: 'what', label: 'What', icon: 'sliders', kind: 'choice', options: list('Higher bitrate', 'Managed profiles', 'An invitation'), start: 'higher-bitrate' }] },
  { id: 'member', as: 'When', label: 'A membership runs out', icon: 'userCheck', gives: ['person'], admin: true, options: [days('days', 'Before', '7')] },
  { id: 'fails', as: 'When', label: 'Something fails', icon: 'warning', admin: true, options: [{ id: 'what', label: 'What', icon: 'server', kind: 'several', options: list('Backups', 'Syncs', 'Connections'), start: [], empty: 'Anything' }] },

  { id: 'quota', as: 'Only if', label: 'Quota is left in Seerr', icon: 'checklist', needs: 'person', admin: true, ways: yes, options: [{ id: 'least', label: 'At least', icon: 'ticket', kind: 'number', note: 'left', min: 1, max: 50, start: '1' }] },
  { id: 'started', as: 'Only if', label: 'They watch what they ask for', icon: 'eye', needs: 'person', admin: true, ways: yes, options: [{ id: 'open', label: 'Not started, at most', icon: 'layers', kind: 'number', note: 'titles', min: 0, max: 50, start: '3' }] },
  { id: 'habit', as: 'Only if', label: 'How much they watched', icon: 'history', needs: 'person', admin: true, ways: list('Most', 'Some', 'Few'), options: [
    { id: 'last', label: 'Looks at the last', icon: 'history', kind: 'number', note: 'requests', min: 3, max: 50, start: '10' }, days('days', 'Counts after', '30'),
    { id: 'one', label: 'One episode counts as', icon: 'film', kind: 'choice', options: list('Watched', 'Half', 'Not watched'), start: 'half' }] },
  { id: 'standing', as: 'Only if', label: 'Standing is', icon: 'userCheck', needs: 'person', admin: true, ways: yes, options: [{ id: 'level', label: 'At least', icon: 'star', kind: 'choice', options: list('Good', 'Reduced', 'Low'), start: 'good' }] },
  { id: 'title', as: 'Only if', label: 'The title is', icon: 'film', needs: 'title', ways: yes, options: [kinds, { id: 'long', label: 'No longer than', icon: 'clock', kind: 'number', note: 'minutes', min: 10, max: 600, start: '120' }] },
  { id: 'hours', as: 'Only if', label: 'It is between', icon: 'moon', ways: yes, options: [{ id: 'from', label: 'From', icon: 'clock', kind: 'time', start: '18:00' }, { id: 'to', label: 'To', icon: 'clock', kind: 'time', start: '22:00' }] },
  { id: 'streams', as: 'Only if', label: 'The server is quiet', icon: 'server', admin: true, ways: yes, options: [{ id: 'most', label: 'Streams, at most', icon: 'play', kind: 'number', min: 0, max: 100, start: '2' }] },
  { id: 'storage', as: 'Only if', label: 'There is room left', icon: 'server', admin: true, ways: yes, options: [{ id: 'free', label: 'At least', icon: 'layers', kind: 'number', note: '% free', min: 1, max: 99, start: '15' }] },

  { id: 'wait', as: 'Wait', label: 'Wait', icon: 'clock', options: [{ id: 'for', label: 'For', icon: 'clock', kind: 'number', note: 'hours', min: 1, max: 720, start: '24' }] },
  { id: 'until-watched', as: 'Wait', label: 'Until they start one', icon: 'play', needs: 'person', admin: true },
  { id: 'until-quota', as: 'Wait', label: 'Until there is quota', icon: 'checklist', needs: 'person', admin: true },
  { id: 'until', as: 'Wait', label: 'Until a time', icon: 'clock', options: [{ id: 'at', label: 'At', icon: 'clock', kind: 'time', start: '18:00' }] },

  { id: 'keep', as: 'Ask', label: 'Still want to watch it?', icon: 'bell', needs: 'title', admin: true, ways: list('Keep it', 'Let it go', 'No answer'), options: [
    days('days', 'Time to answer', '14'), days('last', 'Last reminder before', '3', 'bell'), { id: 'watched', label: 'Watching counts as', icon: 'eye', kind: 'choice', options: list('Keep it', 'No answer'), start: 'keep-it' }] },
  { id: 'admin', as: 'Ask', label: 'Ask an admin', icon: 'shield', ways: list('Approve', 'Decline', 'No answer'), admin: true, options: [days('days', 'Time to answer', '3')] },
  { id: 'pick', as: 'Ask', label: 'Keep, pause or drop?', icon: 'bell', needs: 'title', ways: list('Keep', 'Pause', 'Drop'), options: [days('days', 'Time to answer', '7')] },

  { id: 'approve', as: 'Then', label: 'Send it to Seerr', icon: 'check', needs: 'request', admin: true },
  { id: 'decline', as: 'Then', label: 'Decline it', icon: 'close', needs: 'request', admin: true },
  { id: 'note', as: 'Then', label: 'Send a note', icon: 'bell', options: [{ id: 'who', label: 'To', icon: 'user', kind: 'choice', options: list('Whoever it is about', 'Me', 'Admins'), start: 'whoever-it-is-about' }, { id: 'words', label: 'Says', icon: 'mail', kind: 'text', start: '' }] },
  { id: 'save', as: 'Then', label: 'Keep it for them', icon: 'bookmark', needs: 'title', options: [days('days', 'Ask again after', '30')] },
  { id: 'list', as: 'Then', label: 'Add it to a list', icon: 'list', needs: 'title', options: [{ id: 'which', label: 'List', icon: 'list', kind: 'choice', options: list('Up next', 'Film night'), start: 'up-next' }] },
  { id: 'plan', as: 'Then', label: 'Plan a film night', icon: 'party', options: [{ id: 'who', label: 'With', icon: 'friends', kind: 'choice', options: list('Friends', 'Home'), start: 'friends' }] },
  { id: 'set', as: 'Then', label: 'Set their standing', icon: 'userCheck', needs: 'person', admin: true, options: [{ id: 'level', label: 'To', icon: 'star', kind: 'choice', options: [...list('Good', 'Reduced', 'Low'), { value: 'down', label: 'One lower' }], start: 'good' }] },
  { id: 'limit', as: 'Then', label: 'Set their Seerr quota', icon: 'ticket', needs: 'person', admin: true, options: [{ id: 'share', label: 'To', icon: 'sliders', kind: 'choice', options: list('All of it', 'Half', 'A quarter'), start: 'all-of-it' }] },
  { id: 'bitrate', as: 'Then', label: 'Raise their bitrate', icon: 'hd', needs: 'person', admin: true, options: [{ id: 'to', label: 'To', icon: 'hd', kind: 'number', note: 'Mbps', min: 1, max: 400, start: '80' }, days('days', 'For', '3')] },
  { id: 'job', as: 'Then', label: 'Run a job', icon: 'refresh', admin: true, options: [{ id: 'which', label: 'Which', icon: 'server', kind: 'choice', options: list('Backup', 'Library sync'), start: 'backup' }] },
  { id: 'remove', as: 'Then', label: 'Remove it', icon: 'trash', needs: 'title', admin: true, final: true },
];
export const blockOf = (id: string) => blocks.find((block) => block.id === id)!;
export const groups = ['Only if', 'Wait', 'Ask', 'Then'] as const;
export const aboutWords: Record<About, string> = { title: 'title', person: 'person', request: 'request' };
