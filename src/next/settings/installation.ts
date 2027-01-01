// Everything that is set for the whole server. Each tab is one of the areas the owner opens or closes for an admin, so a setting is never in two.
// How often something runs, and when, is under Automations and only there.
import { choices, languages, number, one, onOff, several, words, type Tab } from './kinds';

const sources = choices({ 'local-preferred': 'Your own first', 'tmdb-only': 'TMDB only', 'jellyfin,trakt,tmdb': 'Jellyfin, Trakt, TMDB', 'tmdb,jellyfin,trakt': 'TMDB, Jellyfin, Trakt', 'tmdb,trakt,jellyfin': 'TMDB, Trakt, Jellyfin', 'trakt,jellyfin,tmdb': 'Trakt, Jellyfin, TMDB', 'trakt,tmdb,jellyfin': 'Trakt, TMDB, Jellyfin' });
export const server: Tab[] = [
  { id: 'people', label: 'People', icon: 'friends', groups: [
    { id: 'joining', name: 'Joining', settings: [
      one('site', 'Who can look', 'eye', choices({ private: 'Members', 'public-profiles': 'Members, and public profiles', 'public-read-only': 'Everyone' }), { keeps: 'siteAccess', also: 'site access public private',
        ask: { to: 'public-read-only', title: 'Let everyone look?', message: 'Anyone with the address can then see what is on this server, without an account. They can’t play or change anything.', yes: 'Let everyone look' } }),
      one('register', 'Who can join', 'mail', choices({ invite: 'With an invite', open: 'Anyone' }), { keeps: 'registrationMode', also: 'registration sign up',
        ask: { to: 'open', title: 'Let anyone join?', message: 'Anyone who finds the address can then make an account. Until now they needed an invite.', yes: 'Let anyone join' } }),
      one('register-with', 'They sign up with', 'key', choices({ jellyfin: 'Jellyfin', trakt: 'Trakt', either: 'Jellyfin or Trakt', none: 'Neither' }), { keeps: 'registrationProvider', also: 'registration provider login' }),
      number('session', 'Stay signed in for', 'clock', 30, [1, 365, 'days'], { keeps: 'sessionLifetimeDays', also: 'session lifetime logout' }),
    ] },
  ] },
  // What runs by itself has pages of its own, like People does: nothing here to list.
  { id: 'automations', label: 'Automations', icon: 'refresh', groups: [] },
  { id: 'services', label: 'Services', icon: 'link', groups: [
    { id: 'facts', name: 'Where details come from', settings: [
      one('facts-details', 'Descriptions', 'info', sources, { keeps: 'metadataSource.details', also: 'metadata title description' }),
      one('facts-artwork', 'Artwork', 'image', sources, { keeps: 'metadataSource.artwork', also: 'metadata posters pictures' }),
      one('facts-release', 'Release dates', 'calendar', sources, { keeps: 'metadataSource.release', also: 'metadata aired' }),
    ] },
    { id: 'worlds', name: 'Worlds', settings: [onOff('worlds', 'Worlds', 'orbit', false, { keeps: 'worlds', line: 'Which titles belong together, from Watch Order', also: 'timeline watch order franchise marvel' })] },
    { id: 'reach', name: 'What may be connected', settings: [
      onOff('trakt', 'Trakt', 'history', true, { keeps: 'enableTrakt', line: 'For everyone’s own account', also: 'sync' }),
      words('ports', 'Ports', 'link', '80, 443, 8096, 8920, 5055', 'None', { keeps: 'allowedProviderPorts', also: 'network provider' }),
      words('hosts', 'Servers', 'server', '', 'Only those above', { keeps: 'serverAllowlist', also: 'network allowlist hosts addresses' }),
    ] },
  ] },
  { id: 'server', label: 'Server', icon: 'server', groups: [
    { id: 'plays', name: 'Streams and subtitles', settings: [
      number('bitrate', 'Most for one stream', 'hd', 120, [1, 1000, 'Mbps'], { keeps: 'maxBitrateMbps', also: 'bitrate limit bandwidth quality' }),
      onOff('convert', 'Converting', 'refresh', true, { keeps: 'allowTranscoding', line: 'For a device that can’t play the file', also: 'transcoding' }),
      one('delivery', 'Streams come', 'broadcast', choices({ 'direct-and-relay': 'The shortest way', 'relay-only': 'Always through Coast' }), { keeps: 'playbackDelivery', also: 'direct relay delivery' }),
      one('server-subtitles', 'Subtitles', 'subtitles', choices({ off: 'Off', preferred: 'If they help', always: 'Always' }), { keeps: 'subtitleDefault', start: 'preferred', line: 'Until someone picks their own', also: 'captions default' }),
      several('server-languages', 'Subtitle languages', 'globe', languages, { keeps: 'subtitleLanguages', start: ['en'], also: 'captions default' }),
    ] },
    { id: 'vr', name: 'VRChat', settings: [
      onOff('hevc', 'HEVC video', 'film', false, { keeps: 'allowVrchatHevc', line: 'Not every headset plays it', also: 'vrchat codec' }),
      number('idle', 'Stops when empty', 'clock', 30, [1, 120, 'minutes'], { keeps: 'vrchatViewerIdleMinutes', also: 'vrchat idle' }),
    ] },
    { id: 'notes', name: 'Notifications', settings: [
      one('server-notes', 'How long they stay', 'clock', choices({ normal: 'A moment', persistent: 'Until closed' }), { keeps: 'notificationLevel', line: 'Until someone picks their own', also: 'toast duration default' }),
      onOff('silence', 'People can turn them off', 'bell', true, { keeps: 'allowNotificationSilencing', also: 'mute silent' }),
    ] },
    { id: 'pictures', name: 'Artwork kept here', settings: [
      onOff('keep-tmdb', 'From TMDB', 'image', true, { keeps: 'cacheTmdbArtwork', also: 'cache posters storage' }),
      onOff('keep-jellyfin', 'From Jellyfin', 'image', true, { keeps: 'cacheServerArtwork', also: 'cache posters storage' }),
      number('keep-size', 'Most it takes up', 'file', 10, [1, 10000, 'GB'], { keeps: 'artworkCopiesGiB', also: 'cache size limit storage disk' }),
    ] },
    { id: 'stats', name: 'Stats', settings: [
      onOff('collect', 'Keep details', 'history', false, { keeps: 'analytics.enabled', line: 'Searches, visits and playback, only on this server', also: 'analytics collection' }),
      number('collect-for', 'Keep them for', 'clock', 90, [1, 3650, 'days'], { keeps: 'analytics.retentionDays', needs: 'collect', also: 'analytics retention' }),
    ] },
    { id: 'backup', name: 'Backups', settings: [number('backups', 'Keep the last', 'save', 14, [1, 90, 'backups'], { keeps: 'backups.keep', also: 'retention' })] },
    { id: 'log', name: 'Log', settings: [
      one('level', 'What it writes down', 'list', choices({ error: 'Errors', warn: 'Warnings', info: 'What happens', debug: 'More', trace: 'Everything' }), { keeps: 'diagnosticLevel', start: 'info', also: 'diagnostics level debug trace' }),
      number('log-size', 'Most it takes up', 'file', 256, [4, 4096, 'MB'], { keeps: 'diagnosticMaxSizeMiB', also: 'diagnostics size' }),
      number('log-age', 'Keep it for', 'clock', 7, [1, 365, 'days'], { keeps: 'diagnosticMaxAgeDays', also: 'diagnostics age' }),
    ] },
    { id: 'develop', name: 'Development', settings: [
      onOff('developer', 'Developer mode', 'lowercase', false, { keeps: 'developerMode', also: 'debug tools',
        ask: { to: true, title: 'Turn on developer mode?', message: 'Coast then starts nothing by itself: jobs, what waits in line and cleaning up all stand still until this is off. You can still start a job yourself.', yes: 'Turn on' } }),
    ] },
  ] },
];
