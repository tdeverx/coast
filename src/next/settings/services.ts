// What Coast connects to: for one person, and for the whole server. Each has a page of its own, with what it takes to connect and what it then does.
import type { IconName } from 'coastal';
import { choices, one, onOff, type Group, type Setting } from './kinds';

/** What has to be filled in to connect it. */
export type Asks = { id: string; label: string; icon: IconName; kind?: 'text' | 'url' | 'password'; /** It may stay empty. */ optional?: true; hint?: string };
export type Service = {
  id: string; name: string; icon: IconName;
  /** What it is good for, in a few words. */
  for: string;
  asks: Asks[];
  /** Whose account it is, when it is connected. */
  as?: string;
  /** When it was last heard from. */
  seen?: string;
  /** Connected through another one, so there is nothing to fill in. */
  by?: string;
  groups: Group[];
};
const address: Asks = { id: 'address', label: 'Address', icon: 'globe', kind: 'url', hint: 'https://' }, home: Asks = { id: 'home', label: 'At home', icon: 'home', kind: 'url', optional: true };
const secret = (label = 'API key'): Asks => ({ id: 'key', label, icon: 'key', kind: 'password' });
const client: Asks[] = [{ id: 'client', label: 'Client ID', icon: 'user' }, secret('Client secret')];

/** Which way it goes, for what can go both ways. */
const ways = (id: string, label: string, icon: IconName, start: string, line?: string): Setting => one(`trakt-${id}`, label, icon, choices({ off: 'Off', in: 'To Coast', out: 'To Trakt', both: 'Both ways' }), { keeps: [`trakt.import.${id}`, `trakt.export.${id === 'live' ? 'scrobble' : id}`], start, line, also: 'trakt sync import export' });

export const logins: Service[] = [
  { id: 'jellyfin', name: 'Jellyfin', icon: 'server', for: 'Your library and what you play', as: 'morgan', seen: 'Now', asks: [address, { id: 'name', label: 'Username', icon: 'atSign' }, { id: 'password', label: 'Password', icon: 'key', kind: 'password' }], groups: [
    { id: 'jellyfin', name: 'What it does', settings: [
      onOff('jellyfin-in', 'Bring over what you play', 'download', true, { keeps: 'jellyfin.importActivity', also: 'jellyfin sync history' }),
      onOff('jellyfin-out', 'Fill in what Jellyfin misses', 'upload', false, { keeps: 'jellyfin.fillMissing', also: 'jellyfin sync tracking' }),
      onOff('jellyfin-gone', 'Unwatched there too', 'undo', false, { keeps: 'jellyfin.syncRemovals', also: 'jellyfin remove' }),
      onOff('jellyfin-live', 'Show what plays there', 'broadcast', true, { keeps: 'jellyfin.live', also: 'jellyfin live activity' }),
    ] },
  ] },
  { id: 'trakt', name: 'Trakt', icon: 'history', for: 'History, ratings and lists', as: 'morgan', seen: '12 minutes ago', asks: [], groups: [
    { id: 'trakt', name: 'What goes where', message: 'Turn on several plays in Trakt first, or a new watch can replace an older one.', settings: [
      ways('history', 'Watch history', 'history', 'both'), ways('progress', 'Progress', 'play', 'both'), ways('ratings', 'Ratings', 'star', 'both'), ways('watchlist', 'Saved for later', 'bookmark', 'both'), ways('lists', 'Lists', 'list', 'in'),
      ways('collection', 'Collection', 'collection', 'off'), ways('trackingStatus', 'Paused and dropped', 'pause', 'in', 'Trakt has only dropped'), ways('rewatch', 'Rewatching', 'replay', 'off', 'To Trakt needs VIP'), ways('live', 'What plays now', 'broadcast', 'out'),
      onOff('trakt-recommendations', 'Recommendations', 'sparkle', true, { keeps: 'trakt.import.recommendations', also: 'trakt' }),
    ] },
    { id: 'trakt-collection', name: 'A collection on Trakt', settings: [
      onOff('trakt-keeps', 'Keep one up to date', 'collection', false, { keeps: 'traktCollection.enabled', also: 'trakt export' }),
      one('trakt-from', 'Made from', 'library', choices({ collected: 'What you collected', personal: 'Your collection', server: 'What is on the server' }), { keeps: 'traktCollection.source', needs: 'trakt-keeps' }),
      onOff('trakt-there', 'Only what can be played', 'check', true, { keeps: 'traktCollection.availableOnly', needs: 'trakt-keeps' }),
      one('trakt-servers', 'Servers', 'server', choices({ dynamic: 'All of them', fixed: 'Only Coast' }), { keeps: 'traktCollection.servers', needs: 'trakt-keeps' }),
    ] },
  ] },
  { id: 'steam', name: 'Steam', icon: 'gamepad', for: 'Games, playtime and achievements', asks: [], groups: [
    { id: 'steam', name: 'What it does', settings: [
      onOff('steam-games', 'Games you own', 'gamepad', true, { keeps: 'steam.owned' }), onOff('steam-time', 'Playtime', 'clock', true, { keeps: 'steam.playtime' }),
      onOff('steam-won', 'Achievements', 'star', true, { keeps: 'steam.achievements' }), onOff('steam-live', 'What you play now', 'broadcast', true, { keeps: 'steam.live' }),
    ] },
  ] },
  { id: 'discord', name: 'Discord', icon: 'chat', for: 'Your status and signing in', asks: [], groups: [
    { id: 'discord', name: 'On your profile', message: 'Discord decides who sees it, not Coast. What you hide in Coast stays hidden there too.', settings: [
      onOff('discord-status', 'Show what you’re on', 'broadcast', false, { keeps: 'discord.status', also: 'discord status activity presence' }),
      onOff('discord-screen', 'Movies and shows', 'film', true, { keeps: 'discord.screen', needs: 'discord-status', also: 'discord watching' }),
      onOff('discord-music', 'Music', 'music', true, { keeps: 'discord.music', needs: 'discord-status', also: 'discord listening' }),
      onOff('discord-reading', 'Books and comics', 'book', true, { keeps: 'discord.reading', needs: 'discord-status', also: 'discord reading' }),
      onOff('discord-join', 'Ask to join button', 'party', true, { keeps: 'discord.join', needs: 'discord-status', line: 'While your status is Open. It opens your Discord profile, where they can write to you', also: 'discord watch together' }),
    ] },
    { id: 'discord-in', name: 'Signing in', settings: [
      onOff('discord-signs-in', 'Sign in with Discord', 'key', false, { keeps: 'discord.signIn', also: 'discord login' }),
    ] },
  ] },
  { id: 'seerr', name: 'Seerr', icon: 'ticket', for: 'Requests', by: 'Jellyfin', as: 'morgan', seen: 'Now', asks: [], groups: [] },
  { id: 'comicvine', name: 'Comic Vine', icon: 'layers', for: 'Comics', asks: [secret()], groups: [] },
];

// The server's own. Which of them there are, and what each is set to, comes from Coast.
export const connected: Service[] = [
  { id: 'jellyfin', name: 'Jellyfin', icon: 'server', for: 'Library, playback and sign-in', asks: [address, home, { ...secret(), optional: true }], groups: [
    { id: 'server-jellyfin', name: 'What it may do', settings: [
      onOff('jellyfin-private', 'On your own network', 'home', false, { keeps: 'integration.privateNetwork', also: 'private address' }),
      one('jellyfin-search', 'Who looks for subtitles', 'subtitles', choices({ viewer: 'Whoever watches', server: 'The server' }), { keeps: 'integration.subtitleSearch' }),
    ] },
  ] },
  { id: 'tmdb', name: 'TMDB', icon: 'film', for: 'Movies and shows', asks: [secret()], groups: [] },
  { id: 'seerr', name: 'Seerr', icon: 'ticket', for: 'Requests', asks: [address, secret()], groups: [
    { id: 'server-seerr', name: 'What it may do', settings: [
      onOff('seerr-private', 'On your own network', 'home', false, { keeps: 'integration.privateNetwork', also: 'private address' }),
      one('seerr-with', 'Signs people in with', 'key', choices({ '': 'Choose a server' }), { keeps: 'integration.associatedJellyfin' }),
    ] },
  ] },
  { id: 'trakt', name: 'Trakt', icon: 'history', for: 'History, ratings and lists', asks: client.slice(0, 1), groups: [] },
  { id: 'discord', name: 'Discord', icon: 'chat', for: 'Statuses and signing in', asks: client, groups: [] },
  { id: 'igdb', name: 'IGDB', icon: 'gamepad', for: 'Games', asks: client, groups: [] },
  { id: 'steam', name: 'Steam', icon: 'gamepad', for: 'Games people own', asks: [secret()], groups: [] },
  { id: 'comicvine', name: 'Comic Vine', icon: 'layers', for: 'Comics', asks: [secret()], groups: [] },
];
