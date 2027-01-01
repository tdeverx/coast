// What Jellyfin itself can hold someone to. The same page for a group, one person and a profile in your home. It starts at what Jellyfin does by itself.
// The hours someone can play in stand among these on the page, and are kept in `people/hours.ts`: they are a list, not a value.
import { choices, languages, number, one, onOff, several, words, type Group, type Setting, type Value } from './kinds';

const flag = (id: string, label: string, icon: Setting['icon'], start = true, more: Partial<Setting> = {}) => onOff(id, label, icon, start, { also: '', line: more.line, needs: more.needs, keeps: `policy.${id}` });
const list = (id: string, label: string, icon: Setting['icon'], hint: string, needs?: string) => words(id, label, icon, '', hint, { keeps: `policy.${id}`, needs });
const limit = (id: string, label: string, icon: Setting['icon'], start: number, unit: string, more: { min?: number; line?: string } = {}) => number(id, label, icon, start, [more.min ?? 0, 1000, unit], { keeps: `policy.${id}`, line: more.line });
const prefer = (id: string, label: string, icon: Setting['icon'], start = false) => onOff(id, label, icon, start, { keeps: `configuration.${id}` });

export const jellyfin: Group[] = [
  { id: 'jf-see', name: 'What they see', settings: [
    several('BlockUnratedItems', 'Hide without an age', 'shield', choices({ Movie: 'Movies', Trailer: 'Trailers', Series: 'Shows', Music: 'Music', Book: 'Books', LiveTvChannel: 'TV channels', LiveTvProgram: 'TV programmes', ChannelContent: 'Channel content', Other: 'The rest' }), { keeps: 'policy.BlockUnratedItems', start: [] }),
    list('AllowedTags', 'Only with these tags', 'check', 'Any'), list('BlockedTags', 'Never with these tags', 'close', 'None'),
    words('MaxParentalSubRating', 'Finer age score', 'shield', '', 'None', { keeps: 'policy.MaxParentalSubRating', digits: true }),
  ] },
  { id: 'jf-play', name: 'Playing', settings: [
    flag('EnableMediaPlayback', 'Playing at all', 'play'), flag('EnableVideoPlaybackTranscoding', 'Convert video', 'film'), flag('EnableAudioPlaybackTranscoding', 'Convert sound', 'volume'), flag('EnablePlaybackRemuxing', 'Repack without converting', 'refresh'),
    flag('ForceRemoteSourceTranscoding', 'Always convert what comes from elsewhere', 'globe', false), flag('EnableContentDownloading', 'Downloads', 'download'), flag('EnableSyncTranscoding', 'Convert for downloads', 'download'), flag('EnableMediaConversion', 'Convert files for good', 'file', false),
    one('SyncPlayAccess', 'SyncPlay', 'party', choices({ CreateAndJoinGroups: 'Start and join', JoinGroups: 'Only join', None: 'Off' }), { keeps: 'policy.SyncPlayAccess' }),
  ] },
  { id: 'jf-may', name: 'What they may change', settings: [
    flag('EnableCollectionManagement', 'Collections', 'collection', false), flag('EnableSubtitleManagement', 'Subtitles', 'subtitles', false), flag('EnableLyricManagement', 'Lyrics', 'headphones', false),
    flag('EnableUserPreferenceAccess', 'Their own preferences', 'sliders'), flag('EnableContentDeletion', 'Delete files', 'trash', false), several('EnableContentDeletionFromFolders', 'Delete files only in', 'trash', [], { keeps: 'policy.EnableContentDeletionFromFolders' }), flag('EnablePublicSharing', 'Share in public', 'share', false),
  ] },
  { id: 'jf-from', name: 'From where', settings: [
    flag('EnableRemoteAccess', 'Away from home', 'globe'), flag('IsHidden', 'Hide when signing in', 'eyeOff'),
    flag('EnableAllDevices', 'Any device', 'layers'), list('EnabledDevices', 'These too', 'layers', 'Device IDs'), flag('EnableRemoteControlOfOtherUsers', 'Control what others play', 'broadcast', false), flag('EnableSharedDeviceControl', 'Control shared devices', 'broadcast'),
    limit('MaxActiveSessions', 'Signed in at once', 'user', 0, '0 is no limit'), limit('LoginAttemptsBeforeLockout', 'Wrong passwords', 'key', -1, 'at most', { min: -1, line: '-1 is no limit, 0 is three' }), list('PasswordResetProviderId', 'Resets passwords', 'key', 'Default'),
  ] },
  { id: 'jf-tv', name: 'Live TV', settings: [flag('EnableLiveTvAccess', 'Live TV', 'party'), flag('EnableLiveTvManagement', 'Recordings', 'save', false), flag('EnableAllChannels', 'Every channel', 'list'), list('EnabledChannels', 'These too', 'check', 'Channel IDs'), list('BlockedChannels', 'Never these', 'close', 'Channel IDs')] },
  { id: 'jf-start', name: 'How Jellyfin starts out', settings: [
    one('AudioLanguagePreference', 'Sound', 'volume', [{ value: 'auto', label: 'Automatic' }, ...languages], { keeps: 'configuration.AudioLanguagePreference' }), one('SubtitleLanguagePreference', 'Subtitles in', 'subtitles', [{ value: 'auto', label: 'Automatic' }, ...languages], { keeps: 'configuration.SubtitleLanguagePreference' }),
    one('SubtitleMode', 'Subtitles', 'subtitles', choices({ Default: 'Default', Smart: 'Smart', OnlyForced: 'Only forced', Always: 'Always', None: 'Off' }), { keeps: 'configuration.SubtitleMode' }),
    prefer('PlayDefaultAudioTrack', 'Play the default sound', 'volume', true), prefer('RememberAudioSelections', 'Remember the sound', 'history', true), prefer('RememberSubtitleSelections', 'Remember subtitles', 'history', true), prefer('EnableNextEpisodeAutoPlay', 'Autoplay', 'autoplay', true),
    prefer('DisplayMissingEpisodes', 'Show missing episodes', 'eye'), prefer('DisplayCollectionsView', 'Show collections', 'collection'), prefer('HidePlayedInLatest', 'Hide what is watched', 'eyeOff', true), prefer('EnableLocalPassword', 'Another password at home', 'home'),
  ] },
];

/** Where Jellyfin keeps it: with what someone may do, or with how they like things. */
export const placeOf = ({ keeps: [key] }: Setting) => { const [part, name] = key!.split('.'); return { part: part === 'policy' ? 'jellyfin' as const : 'jellyfinConfiguration' as const, name: name! }; };
// Jellyfin calls a language by three letters.
const spoken: Record<string, string> = { en: 'eng', de: 'ger', fr: 'fre', es: 'spa', nl: 'dut', ja: 'jpn' }, also: Record<string, string> = { deu: 'de', fra: 'fr', nld: 'nl' };
const isLanguage = ({ id }: Setting) => id.endsWith('LanguagePreference');
/** What Jellyfin keeps, the way a line shows it. Nothing where nothing is said. */
export function shown(setting: Setting, kept: unknown): Value | undefined {
  if (kept === undefined || kept === null) return undefined;
  if (isLanguage(setting)) return Object.entries(spoken).find(([, three]) => three === kept)?.[0] ?? also[kept as string] ?? (kept as string);
  return setting.kind !== 'words' ? (kept as Value) : Array.isArray(kept) ? kept.join(', ') : String(kept);
}
/** And back. Nothing for what was left empty and is one thing, not a list. */
export function kept(setting: Setting, value: Value): unknown {
  if (isLanguage(setting)) return value === 'auto' ? null : spoken[value as string] ?? value;
  if (setting.kind !== 'words') return value;
  const text = String(value).trim();
  if (setting.digits) return text ? Number(text) : undefined;
  return setting.id === 'PasswordResetProviderId' ? text || undefined : text.split(',').map((word) => word.trim()).filter(Boolean);
}
/** What an account Coast makes in Jellyfin starts with, where that is not what Jellyfin does by itself. `provisionPolicy` is what makes it so. */
const made: Record<string, Value> = { EnableContentDownloading: false, EnableLiveTvAccess: false, EnableAllChannels: false, EnableSharedDeviceControl: false, IsHidden: true };
export const startOfMade = (setting: Setting): Value => made[setting.id] ?? setting.start;
/** What means nothing beside what the others say: a list of some while it is all of them, and channels without Live TV. */
export function idles(id: string, says: (id: string) => unknown): boolean {
  const tv = says('EnableLiveTvAccess') === true;
  if (id === 'EnabledDevices') return says('EnableAllDevices') !== false;
  if (id === 'EnableContentDeletionFromFolders') return says('EnableContentDeletion') === true;
  if (id === 'EnabledChannels') return !tv || says('EnableAllChannels') !== false;
  return !tv && ['EnableLiveTvManagement', 'EnableAllChannels', 'BlockedChannels'].includes(id);
}
