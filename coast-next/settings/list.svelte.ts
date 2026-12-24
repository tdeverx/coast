import type { ComponentProps } from 'svelte';
import type { IconName, Switcher } from '../../coastal';

/**
 * The few settings that are worth changing on the way to something else. Everything that shows a setting takes it from
 * here, like the sidebar and the search bar, so it has the same name, icon and choices everywhere.
 * `keeps` says which of Coast's preferences it is. The rest are on the settings page itself.
 */
type Choice = { value: string; label: string };
type Kind =
  | { kind: 'switch'; start: boolean }
  | { kind: 'choice'; options: Choice[]; start: string }
  | { kind: 'several'; options: Choice[]; start: string[]; all: string; none: string }
  | { kind: 'slider'; start: number };
export type Setting = Kind & {
  id: string;
  label: string;
  icon: IconName;
  /** The preferences in Coast it sets. */
  keeps: string[];
  /** Other words someone might search for. */
  also: string;
  /** Not for a managed profile, which has no such preference. */
  own?: boolean;
  /** Only means something while this one is on. */
  needs?: string;
};

export const groups: { name: string; settings: Setting[] }[] = [
  { name: 'Playback', settings: [
    { id: 'next', label: 'Autoplay', icon: 'autoplay', kind: 'switch', start: true, own: true, keeps: ['autoplayNext'], also: 'play next episode automatically' },
    { id: 'original', label: 'Original audio', icon: 'volume', kind: 'switch', start: true, own: true, keeps: ['preferOriginalAudio'], also: 'language dub sound' },
    { id: 'subtitles', label: 'Subtitles', icon: 'subtitles', kind: 'choice', start: 'auto', own: true, keeps: ['subtitlesAlways', 'subtitlePrompt'], also: 'captions language',
      options: [{ value: 'auto', label: 'Automatic' }, { value: 'ask', label: 'Ask me' }, { value: 'always', label: 'Always' }] },
  ] },
  { name: 'People', settings: [
    { id: 'audience', label: 'Who sees you', icon: 'user', kind: 'choice', start: 'friends', own: true, keeps: ['social.audience'], also: 'profile privacy visibility who sees private public',
      options: [{ value: 'public', label: 'Everyone' }, { value: 'friends', label: 'Friends' }, { value: 'private', label: 'Only you' }] },
    { id: 'notify', label: 'Notifications', icon: 'bell', kind: 'several', all: 'All', none: 'None', own: true, keeps: ['socialNotifications'], also: 'notify alerts quiet silent',
      start: ['friend-accepted', 'recommendation', 'reaction', 'synced-invite'],
      options: [{ value: 'friend-accepted', label: 'New friends' }, { value: 'recommendation', label: 'Recommendations' }, { value: 'reaction', label: 'Reactions' }, { value: 'synced-invite', label: 'Party invites' }] },
  ] },
  { name: 'Look', settings: [
    { id: 'weather', label: 'Seasonal effects', icon: 'snow', kind: 'switch', start: true, keeps: ['seasonalEffects.mode'], also: 'snow rain weather' },
    { id: 'strength', label: 'Strength', icon: 'sliders', kind: 'slider', start: 65, needs: 'weather', keeps: ['seasonalEffects.mix.intensity'], also: 'snow rain amount intensity' },
  ] },
];

/** Open: friends can join whatever you are watching, without an invite. */
export const statuses = [
  { value: 'open', label: 'Open', tone: 'info' },
  { value: 'online', label: 'Online', tone: 'success' }, { value: 'away', label: 'Away', tone: 'warning' },
  { value: 'busy', label: 'Busy', tone: 'danger' }, { value: 'invisible', label: 'Invisible' },
] satisfies ComponentProps<typeof Switcher>['statuses'];

type Value = boolean | string | string[] | number;
/** What everything is set to. Kept for as long as the page is open. */
export class Settings {
  now = $state<Record<string, Value>>(Object.fromEntries(groups.flatMap((group) => group.settings.map(({ id, start }) => [id, start]))));
  /** How you are, one of `statuses`. The hub and the search both set it. */
  status = $state('online');
  /** The groups that have something in them for whoever is in use. */
  for = (managed: boolean) => groups.map((group) => ({ ...group, settings: group.settings.filter((setting) => !(managed && setting.own)) })).filter((group) => group.settings.length);
  off = (setting: Setting) => !!setting.needs && !this.now[setting.needs];
}
