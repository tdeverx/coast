// What Jellyfin itself can hold someone to. The same page for a group, one person and a profile in your home. It starts at what Jellyfin does by itself.
import { choices, languages, number, one, onOff, several, words, type Group, type Setting } from './kinds';

const flag = (id: string, label: string, icon: Setting['icon'], start = true, more: Partial<Setting> = {}) => onOff(id, label, icon, start, { also: '', line: more.line, needs: more.needs, keeps: `policy.${id}` });
const list = (id: string, label: string, icon: Setting['icon'], hint: string, needs?: string) => words(id, label, icon, '', hint, { keeps: `policy.${id}`, needs });
const limit = (id: string, label: string, icon: Setting['icon'], start: number, unit: string, max = 1000) => number(id, label, icon, start, [0, max, unit], { keeps: `policy.${id}` });
const prefer = (id: string, label: string, icon: Setting['icon'], start = false) => onOff(id, label, icon, start, { keeps: `configuration.${id}` });

export const jellyfin: Group[] = [
  { id: 'jf-see', name: 'What they see', settings: [
    several('BlockUnratedItems', 'Hide without an age', 'shield', choices({ Movie: 'Films', Trailer: 'Trailers', Series: 'Series', Music: 'Music', Book: 'Books', LiveTvChannel: 'TV channels', LiveTvProgram: 'TV programmes', ChannelContent: 'Channel content', Other: 'The rest' }), { keeps: 'policy.BlockUnratedItems', start: [] }),
    list('AllowedTags', 'Only with these tags', 'check', 'Any'), list('BlockedTags', 'Never with these tags', 'close', 'None'),
    limit('MaxParentalSubRating', 'Finer age score', 'shield', 0, 'at most'),
  ] },
  { id: 'jf-when', name: 'When', settings: [
    flag('AccessSchedules', 'Only at set times', 'clock', false),
    one('days', 'On', 'calendar', choices({ Everyday: 'Every day', Weekday: 'Weekdays', Weekend: 'Weekends', Monday: 'Monday', Tuesday: 'Tuesday', Wednesday: 'Wednesday', Thursday: 'Thursday', Friday: 'Friday', Saturday: 'Saturday', Sunday: 'Sunday' }), { keeps: 'policy.AccessSchedules', needs: 'AccessSchedules' }),
    number('from', 'From', 'clock', 7, [0, 24, 'o’clock'], { keeps: 'policy.AccessSchedules', needs: 'AccessSchedules' }), number('to', 'Until', 'moon', 20, [0, 24, 'o’clock'], { keeps: 'policy.AccessSchedules', needs: 'AccessSchedules' }),
  ] },
  { id: 'jf-play', name: 'Playing', settings: [
    flag('EnableMediaPlayback', 'Playing at all', 'play'), flag('EnableVideoPlaybackTranscoding', 'Convert video', 'film'), flag('EnableAudioPlaybackTranscoding', 'Convert sound', 'volume'), flag('EnablePlaybackRemuxing', 'Repack without converting', 'refresh'),
    flag('ForceRemoteSourceTranscoding', 'Always convert what comes from elsewhere', 'globe', false), flag('EnableContentDownloading', 'Downloads', 'download'), flag('EnableSyncTranscoding', 'Convert for downloads', 'download'), flag('EnableMediaConversion', 'Convert files for good', 'file', false),
    one('SyncPlayAccess', 'SyncPlay', 'party', choices({ CreateAndJoinGroups: 'Start and join', JoinGroups: 'Only join', None: 'Off' }), { keeps: 'policy.SyncPlayAccess' }),
  ] },
  { id: 'jf-may', name: 'What they may change', settings: [
    flag('EnableCollectionManagement', 'Collections', 'collection', false), flag('EnableSubtitleManagement', 'Subtitles', 'subtitles', false), flag('EnableLyricManagement', 'Lyrics', 'headphones', false),
    flag('EnableUserPreferenceAccess', 'Their own preferences', 'sliders'), flag('EnableContentDeletion', 'Delete files', 'trash', false), flag('EnablePublicSharing', 'Share in public', 'share', false),
  ] },
  { id: 'jf-from', name: 'From where', settings: [
    flag('EnableRemoteAccess', 'Away from home', 'globe'), flag('IsHidden', 'Hide when signing in', 'eyeOff'),
    flag('EnableAllDevices', 'Any device', 'layers'), list('EnabledDevices', 'These too', 'layers', 'Device IDs'), flag('EnableRemoteControlOfOtherUsers', 'Control what others play', 'broadcast', false), flag('EnableSharedDeviceControl', 'Control shared devices', 'broadcast'),
    limit('MaxActiveSessions', 'Signed in at once', 'user', 0, '0 is no limit'), limit('LoginAttemptsBeforeLockout', 'Wrong passwords', 'key', 0, '0 is the default'), list('PasswordResetProviderId', 'Resets passwords', 'key', 'Default'),
  ] },
  { id: 'jf-tv', name: 'Live TV', settings: [flag('EnableLiveTvAccess', 'Live TV', 'party'), flag('EnableLiveTvManagement', 'Recordings', 'save', false), flag('EnableAllChannels', 'Every channel', 'list'), list('EnabledChannels', 'These too', 'check', 'Channel IDs'), list('BlockedChannels', 'Never these', 'close', 'Channel IDs')] },
  { id: 'jf-start', name: 'How Jellyfin starts out', settings: [
    one('AudioLanguagePreference', 'Sound', 'volume', [{ value: 'auto', label: 'Automatic' }, ...languages], { keeps: 'configuration.AudioLanguagePreference' }), one('SubtitleLanguagePreference', 'Subtitles in', 'subtitles', [{ value: 'auto', label: 'Automatic' }, ...languages], { keeps: 'configuration.SubtitleLanguagePreference' }),
    one('SubtitleMode', 'Subtitles', 'subtitles', choices({ Default: 'Default', Smart: 'Smart', OnlyForced: 'Only forced', Always: 'Always', None: 'Off' }), { keeps: 'configuration.SubtitleMode' }),
    prefer('PlayDefaultAudioTrack', 'Play the default sound', 'volume', true), prefer('RememberAudioSelections', 'Remember the sound', 'history', true), prefer('RememberSubtitleSelections', 'Remember subtitles', 'history', true), prefer('EnableNextEpisodeAutoPlay', 'Autoplay', 'autoplay', true),
    prefer('DisplayMissingEpisodes', 'Show missing episodes', 'eye'), prefer('DisplayCollectionsView', 'Show collections', 'collection'), prefer('HidePlayedInLatest', 'Hide what is watched', 'eyeOff', true), prefer('EnableLocalPassword', 'Another password at home', 'home'),
  ] },
];
