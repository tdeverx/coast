// Everything someone sets for themselves, by the tab and the group it stands in. What is not a value, like a password, is on the page itself.
import { collectionRules } from '#lib/collection/preferences.js';
import { effectOptions, presetOptions, presets, themeGroups, type PresetId } from '#lib/seasonal/catalog.js';
import { aboutEmail, emailKinds } from '#lib/emails/model.js';
import type { GreyArea } from '#lib/media/grey-areas.js';
import type { NoticeKind } from '#lib/notifications/calm.js';
import { choices, languages, number, one, onOff, several, slider, type Choice, type Setting, type Tab, type Value } from './kinds';

const own = true, near = true;
const icons = { screen: 'film', music: 'music', book: 'book', comic: 'comic', game: 'gamepad' } as const;
const media = choices({ screen: 'Movies and shows', music: 'Music', book: 'Books', comic: 'Comics', game: 'Games' });
const who = choices({ public: 'Everyone', friends: 'Friends', private: 'Only you' });
const sections = { details: ['About you', 'user'], collection: ['Collection', 'collection'], activity: ['Activity', 'history'], progress: ['Progress', 'play'], favourites: ['Pinned', 'pin'], ratings: ['Ratings', 'star'], presence: ['What you’re doing', 'broadcast'], reactions: ['Reactions', 'smile'], insights: ['Stats', 'sparkle'] } as const;

/** The old interface shares these names, so the one that says it otherwise there is told here. */
const names: Record<string, string> = { premiere: 'Movie premiere' };
const effects = (from: readonly { id: string; label: string; group?: string }[]): Choice[] => from.map(({ id, label, group }) => ({ value: id, label: names[id] ?? label, group }));
/** One part of someone's own mix. */
const part = (field: string, label: string, icon: Setting['icon'], from: keyof typeof effectOptions, start?: string) => one(`mix-${field}`, label, icon, effects(effectOptions[from]), { keeps: `seasonalEffects.mix.${field}`, start, needs: 'mix' });

/** What happens to one kind of notice. */
const hears = (kind: NoticeKind, label: string, icon: Setting['icon']) => one(`hear-${kind}`, label, icon, [{ value: 'say', label: 'Say it', line: 'In the pill, and in Activity' }, { value: 'keep', label: 'Keep it', line: 'Only in Activity' }, { value: 'off', label: 'Off' }], { keeps: `notices.how.${kind}`, own, also: 'notify alerts mute' });

/** One part of Coast where what is missing can be in black and white. */
const grey = (area: GreyArea, label: string, icon: Setting['icon'], line?: string) => onOff(`grey-${area}`, label, icon, true, { keeps: 'monochromeExcept', needs: 'missing', line, also: 'black and white missing unavailable monochrome grey gray' });

/** What is a page of its own over its tab, by how its groups begin. */
export const deeper: Record<string, string> = { mix: 'Your own mix', grey: 'Black and white' };
export const deeperOf = (group: string) => Object.keys(deeper).find((id) => group === id || group.startsWith(`${id}-`));

export const yours: Tab[] = [
  { id: 'profile', label: 'Profile', icon: 'user', groups: [
    { id: 'watching', name: 'Who’s watching', settings: [
      onOff('homes', 'Home profiles', 'home', false, { keeps: 'features.homeProfiles', line: 'For whoever watches with you', own, also: 'household family kids child' }),
      onOff('skip-picker', 'Skip the profile picker', 'friends', true, { keeps: 'skipSingleProfilePicker', line: 'While you’re the only one', own, also: 'home profiles start who is watching' }),
    ] },
  ] },
  { id: 'security', label: 'Security', icon: 'shield', groups: [
    { id: 'apps', name: 'Keys', settings: [onOff('api', 'Apps can use your account', 'key', true, { keeps: 'features.api', own, also: 'api token webhook developer' })] },
  ] },
  { id: 'playback', label: 'Playback', icon: 'play', groups: [
    { id: 'next', name: 'What comes next', settings: [
      onOff('next', 'Autoplay', 'autoplay', true, { keeps: 'autoplayNext', own, near, also: 'play next episode automatically' }),
      number('countdown', 'Waits for', 'clock', 15, [1, 120, 'seconds'], { keeps: 'autoplayCountdownSeconds', own, needs: 'next', also: 'countdown autoplay next episode' }),
    ] },
    { id: 'words', name: 'Language', settings: [
      onOff('original', 'Original audio', 'volume', true, { keeps: 'preferOriginalAudio', own, near, also: 'language dub sound' }),
      one('subtitles', 'Subtitles', 'subtitles', choices({ auto: 'Automatic', ask: 'Ask me', always: 'Always' }), { keeps: ['subtitlesAlways', 'subtitlePrompt'], own, near, also: 'captions language' }),
      several('subtitle-languages', 'Subtitle languages', 'globe', languages, { keeps: 'subtitleLanguages', start: ['en'], none: 'Like the server', own, also: 'captions' }),
    ] },
    { id: 'where', name: 'In Coast', settings: [
      onOff('player', 'Play movies, shows and music', 'play', true, { keeps: 'features.playback', also: 'playback player stream' }),
      onOff('reader', 'Read books and comics', 'book', true, { keeps: 'features.reader', own, also: 'reader file open' }),
      // New: Coast's controls have one place, and it has no chat yet.
      one('pill-side', 'Controls and chat stand', 'sliders', choices({ left: 'On the left', middle: 'In the middle', right: 'On the right' }), { keeps: 'playerPillSide', own, also: 'player pill party chat messages reactions position corner side centre center' }),
    ] },
    { id: 'counts', name: 'Music and comics', settings: [
      slider('heard', 'A song counts at', 'headphones', 50, { keeps: 'listenThreshold', tells: true, own, also: 'listen threshold scrobble heard percent' }),
      onOff('odd-page', 'Drop an odd last page', 'book', true, { keeps: 'sanitizeOddReadingPages', line: 'When a comic is read two pages at a time', own, also: 'comic spreads reading unmatched' }),
    ] },
    { id: 'links', name: 'Links you shared', settings: [onOff('sharing', 'Share what plays with a link', 'share', true, { keeps: 'features.sharing', own, needs: 'player', also: 'playback invitations stream link' })] },
  ] },
  { id: 'library', label: 'Library', icon: 'library', groups: [
    { id: 'uses', name: 'What you use', settings: [
      several('media', 'Media', 'layers', media, { keeps: ['features.screen', 'features.music', 'features.game', 'features.book', 'features.comic'], also: 'movies films shows series tv music games books comics hide' }),
      onOff('requests', 'Requests', 'ticket', true, { keeps: 'features.requests', also: 'ask for new media seerr' }),
      onOff('planning', 'Upcoming and reminders', 'calendar', true, { keeps: 'features.planning', own, also: 'planning calendar' }),
    ] },
    { id: 'joins', name: 'What joins your collection', settings: media.map(({ value, label }) => several(`joins-${value}`, label, icons[value as keyof typeof icons], collectionRules.map((rule) => ({ value: rule.value, label: rule.value === 'dropped' ? 'Dropped' : rule.value === 'favourite' ? 'Pinned' : rule.label })), {
      keeps: `collection.${value}`, start: collectionRules.map((rule) => rule.value).filter((rule) => rule !== 'dropped' && !(rule === 'queue' && (value === 'book' || value === 'comic'))), own, also: 'collection saved pinned favourites rated lists queue history' })) },
    { id: 'taste', name: 'Your taste', settings: [
      onOff('personal', 'Recommendations', 'sparkle', true, { keeps: 'features.personalisation', line: 'From what you watch, play and rate', own, also: 'personalisation taste profile' }),
      onOff('match', 'Matches on cards', 'star', true, { keeps: 'features.cardTasteScores', own, needs: 'personal', also: 'taste score percent badge' }),
    ] },
    { id: 'history', name: 'History', settings: [
      onOff('stats', 'Your stats', 'history', true, { keeps: 'features.analyticsDashboard', own, also: 'analytics activity insights dashboard' }),
      onOff('unwatch', 'Unwatched forgets every watch', 'undo', false, { keeps: 'clearPlaysOnUnwatch', line: 'Also on services that allow it', own, also: 'clear watch history marking unwatched' }),
    ] },
  ] },
  { id: 'privacy', label: 'Privacy', icon: 'eye', groups: [
    { id: 'sees', name: 'Who sees you', settings: [
      one('audience', 'Who sees you', 'eye', who, { keeps: 'social.audience', start: 'friends', own, near, also: 'profile privacy visibility who sees private public' }),
      several('seen-media', 'What they see', 'layers', media, { keeps: 'social.media', own, also: 'privacy media share movies films shows series music games books comics' }),
      onOff('wishes', 'Show admins what you miss', 'shield', true, { keeps: 'shareDemand', line: 'Titles you want and your requests', own, also: 'share missing titles demand' }),
    ] },
    { id: 'parts', name: 'Part by part', settings: Object.entries(sections).map(([id, [label, icon]]) => one(`sees-${id}`, label, icon, [{ value: 'same', label: 'Same' }, ...who], { keeps: `social.sections.${id}`, own, also: 'privacy profile who sees' })) },
    { id: 'together', name: 'Together', settings: [
      onOff('social', 'Friends', 'friends', true, { keeps: 'features.social', own, also: 'social recommendations reactions' }),
      onOff('presence', 'Show when you’re here', 'broadcast', true, { keeps: 'features.presence', own, needs: 'social', also: 'online status live activity presence' }),
      onOff('parties', 'Parties', 'party', true, { keeps: 'features.parties', own, needs: 'social', also: 'watch together synced' }),
      // New: Coast keeps what is said in a party, and this is the one place that says so.
      onOff('keep-chat', 'Keep your party messages', 'chat', true, { keeps: 'social.keepPartyMessages', line: 'Coast keeps messages and reactions from parties, with their place in the movie', own, needs: 'parties', also: 'chat reactions history privacy stored saved record delete' }),
    ] },
  ] },
  { id: 'notifications', label: 'Notifications', icon: 'bell', groups: [
    { id: 'hear', name: 'What you hear about', settings: [
      one('hear', 'Notifications', 'bell', choices({ everything: 'Everything', calm: 'Calm', silent: 'Silent' }), { keeps: 'notices.how', own, near, also: 'notify alerts quiet silent mute less' }),
    ] },
    { id: 'hear-friends', name: 'Friends', settings: [
      hears('reactions', 'Reactions', 'heart'), hears('tips', 'Recommendations', 'sparkle'), hears('friends', 'New friends', 'friends'), hears('plans', 'Plans', 'calendar'), hears('near', 'On your episode', 'broadcast'),
      onOff('hear-invites', 'Party invites', 'party', true, { keeps: 'socialNotifications', own, also: 'notify seat join' }),
    ] },
    { id: 'hear-library', name: 'Library', settings: [hears('requests', 'Your requests', 'ticket'), hears('reports', 'Your reports', 'flag'), hears('new', 'New on your list', 'bookmark'), hears('episodes', 'New episodes', 'tv')] },
    { id: 'hear-coast', name: 'Coast', settings: [hears('sync', 'Trakt', 'refresh'), hears('notices', 'From whoever runs it', 'shield')] },
    { id: 'hear-less', name: 'Only in Activity', settings: [several('fewer', 'Fewer from', 'friends', [], { keeps: 'notices.fewer', own, also: 'notify less person mute' })] },
    { id: 'closed', name: 'When Coast is closed', settings: [] },
    { id: 'stay', name: 'In the pill', settings: [
      one('notes-stay', 'How long they stay', 'clock', choices({ server: 'Like the server', normal: 'A moment', persistent: 'Until you close them' }), { keeps: 'notificationLevel', also: 'notification duration toast' }),
    ] },
    { id: 'emails', name: 'By email', settings: [
      several('emails', 'Emails', 'mail', emailKinds.map((value): Choice => { const { label, line, group } = aboutEmail(value); return { value, label, line, group }; }), { keeps: 'emails.kinds', start: [], own, also: 'mail notify letter' }),
      one('newsletter', 'Newsletter', 'calendar', choices({ off: 'Off', week: 'Every Friday', month: 'On the 1st' }), { keeps: 'emails.news', own, also: 'email mail weekly monthly digest new this week' }),
    ] },
  ] },
  { id: 'appearance', label: 'Appearance', icon: 'sparkle', groups: [
    // New: Coast has no such preference yet. What everything is made of is a page of its own, `yours/Theme.svelte`, and is kept on the device, as the blur is.
    { id: 'theme', name: 'Theme', settings: [] },
    // New: Coast has no such preference yet. Simple and None are for a slow device: one strength under a fade, or only the dark on that curve.
    { id: 'blur', name: 'Blur', settings: [one('progressive', 'Progressive blur', 'layers', choices({ auto: 'Automatic', on: 'On', off: 'Simple', none: 'None' }), { keeps: 'progressiveBlur', start: 'none', line: 'Automatic fades on a phone', also: 'performance slow potato glass fade speed device' })] },
    { id: 'layout', name: 'Layout', settings: [
      onOff('wide', 'Use the full width', 'fullscreen', false, { keeps: 'fullWidth', also: 'layout wide screen' }),
      // New: Coast has no such preference yet.
      onOff('rail', 'Mini sidebar', 'friends', true, { keeps: 'miniSidebar', line: 'Friends along the side', also: 'rail strip compact hub friends faces' }),
    ] },
    { id: 'titles', name: 'Titles', settings: [
      onOff('original-titles', 'Original titles', 'uppercase', false, { keeps: 'originalTitles', also: 'language foreign name' }),
      one('region', 'Region', 'globe', choices({ auto: 'Automatic', GB: 'United Kingdom', US: 'United States', DE: 'Germany', FR: 'France', NL: 'Netherlands', JP: 'Japan' }), { keeps: 'region', line: 'For dates and age ratings', also: 'country release' }),
    ] },
    { id: 'grey', name: 'Missing titles', settings: [onOff('missing', 'Black and white if missing', 'image', true, { keeps: 'monochromeMissing', also: 'unavailable artwork monochrome grey gray' })] },
    // New: the classic interface has it everywhere or nowhere.
    { id: 'grey-where', name: 'Where', settings: [
      grey('for-you', 'For You', 'home'), grey('upcoming', 'Upcoming and calendar', 'clock'), grey('library', 'Library and lists', 'library'),
      grey('titles', 'Title pages', 'film', 'Also collections, worlds and people'), grey('search', 'Search', 'search'), grey('side', 'Sidebar and notifications', 'bell'),
    ] },
    { id: 'cards', name: 'Cards', settings: [onOff('badges', 'Your own badges', 'layers', true, { keeps: 'features.cardLayouts', also: 'personalise media card layout corners' })] },
    { id: 'season', name: 'Seasons', settings: [
      onOff('weather', 'Seasonal effects', 'snow', false, { keeps: 'seasonalEffects.mode', near, also: 'snow rain weather' }),
      slider('strength', 'Strength', 'sliders', 65, { keeps: 'seasonalEffects.mix.intensity', needs: 'weather', near, also: 'snow rain amount intensity' }),
      ...themeGroups.map(({ label, themes }) => several(`themes-${label.toLowerCase()}`, label, label === 'Seasons' ? 'calendar' : 'sparkle', effects(themes).map(({ value, label }) => ({ value, label })), { keeps: 'seasonalEffects.disabledThemes', needs: 'weather', also: 'theme christmas halloween winter holidays' })),
      onOff('behind', 'Keep behind the sidebar', 'layers', true, { keeps: 'seasonalEffects.mix.behindSidebar', needs: 'weather', also: 'snow rain hub' }),
    ] },
    { id: 'mix', name: 'Your own mix', settings: [
      onOff('mix', 'Use your own mix', 'sliders', false, { keeps: 'seasonalEffects.mode', line: 'All year, in place of the seasons', needs: 'weather', also: 'custom effects weather' }),
      one('mix-preset', 'Start from', 'sparkle', effects(presetOptions), { keeps: 'seasonalEffects.mix', start: 'rain', needs: 'mix', also: 'preset recipe', fills: (id) => { const { mix, precipitation, particles } = presets[id as PresetId]; return Object.fromEntries(Object.entries({ ...mix, precipitation, particles }).map(([field, value]) => [`mix-${field}`, value as Value])); } }),
    ] },
    { id: 'mix-sky', name: 'Weather and sky', settings: [
      part('rain', 'Falling', 'rain', 'rain', 'rain'), part('rain2', 'And', 'snow', 'rain', 'off'),
      slider('mix-precipitation', 'How much', 'sliders', 100, { keeps: 'seasonalEffects.mix.precipitation', max: 300, step: 5, tells: true, needs: 'mix' }),
      part('look', 'Sky', 'moon', 'look', 'overcast'),
    ] },
    { id: 'mix-wind', name: 'Wind', settings: [part('direction', 'Direction', 'arrow', 'direction'), part('strength', 'Strength', 'sliders', 'strength'), part('gusts', 'Gusts', 'shuffle', 'gusts')] },
    { id: 'mix-air', name: 'In the air', settings: [
      part('material', 'Particles', 'sparkle', 'material', 'none'), part('materialPalette', 'Their colours', 'image', 'palette'), part('second', 'And', 'sparkle', 'material', 'none'), part('secondPalette', 'Their colours', 'image', 'palette'),
      slider('mix-particles', 'How much', 'sliders', 100, { keeps: 'seasonalEffects.mix.particles', max: 200, step: 5, tells: true, needs: 'mix' }),
    ] },
    { id: 'mix-glass', name: 'On the glass', settings: [
      part('finish', 'Finish', 'layers', 'finish', 'none'), part('finishPalette', 'Its colours', 'image', 'palette'), part('surface', 'Water', 'rain', 'surface', 'runoff'), part('header', 'Along the top', 'star', 'header', 'none'), part('headerPalette', 'Its colours', 'image', 'palette'),
      onOff('mix-accumulate', 'Snow piles up', 'snow', true, { keeps: 'seasonalEffects.mix.accumulate', needs: 'mix' }),
      onOff('mix-pointer', 'Brush it away', 'sparkle', true, { keeps: 'seasonalEffects.mix.pointer', needs: 'mix', line: 'With the pointer' }),
      onOff('mix-paused', 'Hold it still', 'pause', false, { keeps: 'seasonalEffects.mix.paused', needs: 'mix' }),
    ] },
    // New: Coast has no such preference, it is kept in the browser it is for.
    { id: 'saved', name: 'Saved pictures', settings: [number('kept-pictures', 'Up to', 'image', 500, [0, 20000, 'MB'], { keeps: 'keptPictures', line: 'In this browser', also: 'cache size storage artwork posters limit' })] },
    { id: 'debug', name: 'Debug view', settings: [onOff('numbers', 'Performance numbers', 'sliders', false, { keeps: 'performanceNumbers', line: 'On this device', also: 'debug on screen fps frames stutter performance speed slow' })] },
  ] },
  // What stands in it is no setting, see `yours/`.
  { id: 'automations', label: 'Automations', icon: 'refresh', groups: [] },
  { id: 'services', label: 'Services', icon: 'link', groups: [
    { id: 'differs', name: 'When they differ', settings: [
      one('winner', 'Follow', 'link', choices({ manual: 'Ask you', coast: 'Coast', jellyfin: 'Jellyfin', trakt: 'Trakt' }), { keeps: 'syncConflictWinner', own, also: 'sync conflict preferred account' }),
    ] },
  ] },
  { id: 'about', label: 'About', icon: 'info', groups: [] },
];

/** How they stand under each other in the settings: what is about you, what Coast is like for you, what it does for you, and the rest. */
export const parts = [
  { name: 'You', tabs: ['profile', 'security', 'privacy'] },
  { name: 'Coast', tabs: ['appearance', 'playback', 'library', 'notifications'] },
  { name: 'For you', tabs: ['automations', 'services'] },
  { name: 'More', tabs: ['about'] },
];
