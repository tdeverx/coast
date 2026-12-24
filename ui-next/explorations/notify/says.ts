// Every kind of thing Coast can tell you. The first four groups cover what Coast sends today; goals are on the roadmap.
import type { Say } from './note.svelte';
type Send = { id: string; name: string; set: string; say: Say };
const S = (set: string, name: string, say: Say): Send => ({ id: say.id, name, set, say });
export const sends: Send[] = [
  S('Friends', 'Party invite', { id: 'party', level: 'waits', group: 'friends', urgent: true, who: ['joss'], art: 'night-ferry', text: 'Joss saved you a seat', line: 'Night Ferry, with Devi', seconds: 252, act: { text: 'Join', says: 'You’re in', line: 'Night Ferry, with Joss and Devi' }, go: { kind: 'party' } }),
  S('Friends', 'Friend request', { id: 'bea', level: 'waits', group: 'friends', who: ['bea'], text: 'Bea wants to be friends', line: 'Knows Mira and Ana', answer: { yes: 'You and Bea are friends', yesLine: '80% match', no: 'Declined' } }),
  S('Friends', 'Friend accepted', { id: 'ana', level: 'stays', group: 'friends', who: ['ana'], art: 'paper-astronomers', text: 'Ana said yes', line: '88% match', go: { kind: 'friend', id: 'ana' } }),
  S('Friends', 'Recommendation', { id: 'theo', level: 'stays', group: 'friends', who: ['theo'], art: 'understory', text: 'Theo thinks you’d like this', line: 'Understory', act: { text: 'Save', icon: 'bookmark', says: 'Saved for later', line: 'Understory, from Theo' }, go: { kind: 'title', id: 'understory' } }),
  S('Friends', 'Reaction', { id: 'loved', level: 'stays', group: 'friends', who: ['mira'], art: 'saltglass', text: 'Mira loved your rating', line: 'Saltglass, 9 out of 10', go: { kind: 'title', id: 'saltglass' } }),
  S('Friends', 'Plans', { id: 'plan', level: 'stays', group: 'friends', who: ['devi'], art: 'low-sun', text: 'Devi is in for Friday', line: 'Low Sun, 8:00 PM', go: { kind: 'soon' } }),
  S('Library', 'Request ready', { id: 'ready', level: 'stays', group: 'library', art: 'winterkeep', text: 'Winterkeep is ready', line: 'You asked for it on Monday', act: { text: 'Play', icon: 'play', says: 'Playing Winterkeep', line: 'Living room' }, go: { kind: 'title', id: 'winterkeep' } }),
  S('Library', 'Request moving', { id: 'moving', level: 'stays', group: 'library', art: 'amber-route', text: 'The Amber Route is coming', line: 'Downloading', steps: 2, go: { kind: 'requests' } }),
  S('Library', 'Request turned down', { id: 'no', level: 'stays', group: 'library', art: 'low-sun', text: 'Low Sun has to wait', line: 'Not out at home yet', go: { kind: 'requests' } }),
  S('Library', 'Request to approve', { id: 'rowan', level: 'waits', group: 'library', who: ['rowan'], art: 'amber-route', text: 'Rowan asked for a film', line: 'The Amber Route', answer: { yes: 'Approved for Rowan', no: 'Turned down' }, go: { kind: 'requests' } }),
  S('Library', 'New episode', { id: 'airs', level: 'stays', group: 'library', art: 'kestrel-station', text: 'Kestrel Station is on', line: 'S3 E7, just now', go: { kind: 'title', id: 'kestrel-station' } }),
  S('You did something', 'Saved', { id: 'saved', level: 'passes', group: 'library', art: 'saltglass', text: 'Saved for later', line: 'Saltglass', undo: true, go: { kind: 'saved', name: 'Later' } }),
  S('You did something', 'Taking a while', { id: 'adding', level: 'passes', group: 'library', art: 'parallax-motel', text: 'Adding to Rainy Sundays', work: { done: 0, of: 24, says: '24 films added' }, line: 'Rainy Sundays', go: { kind: 'saved', name: 'Lists' } }),
  S('You did something', 'Didn’t work', { id: 'failed', level: 'passes', group: 'library', icon: 'star', bad: true, holds: true, urgent: true, text: 'Your rating didn’t save', line: 'Jellyfin didn’t answer', act: { text: 'Try again', says: 'Rating saved', line: 'Saltglass, 9 out of 10' } }),
  S('Goals', 'Award', { id: 'award', level: 'stays', group: 'goals', badge: { art: 'saltglass', shape: 'soft' }, art: 'saltglass', text: 'Whole shore', line: 'A season in a week', go: { kind: 'activity' } }),
  S('Goals', 'Challenge', { id: 'race', level: 'stays', group: 'goals', who: ['mira'], art: 'winterkeep', text: 'Mira just passed you', line: 'Twelve before New Year', go: { kind: 'activity' } }),
  S('Goals', 'Recap', { id: 'recap', level: 'stays', group: 'goals', art: 'hollow-tide', text: 'Your week is ready', line: '14 hours, 9 titles', go: { kind: 'week' } }),
  S('Coast', 'Service trouble', { id: 'down', level: 'waits', group: 'coast', icon: 'server', bad: true, text: 'Jellyfin stopped answering', line: 'You can still browse', act: { text: 'Try again', says: 'Jellyfin is back' }, go: { kind: 'settings' } }),
  S('Coast', 'Sign in again', { id: 'trakt', level: 'waits', group: 'coast', icon: 'link', text: 'Trakt signed you out', line: 'Nothing is lost', act: { text: 'Sign in', says: 'Trakt is connected' }, go: { kind: 'settings' } }),
  S('Coast', 'Something to check', { id: 'check', level: 'stays', group: 'coast', icon: 'refresh', text: 'Trakt and Coast disagree', line: '2 ratings to check', go: { kind: 'settings' } }),
  S('Coast', 'From your admin', { id: 'admin', level: 'stays', group: 'coast', icon: 'shield', text: 'Coast restarts at 11', line: 'Back in a minute', go: { kind: 'activity' } }),
  S('Coast', 'Membership ending', { id: 'ends', level: 'stays', group: 'coast', icon: 'key', text: 'Your access ends Friday', line: 'Ask Rowan to renew it', go: { kind: 'settings' } })
];
const get = (id: string, at: string, more: Partial<Say> = {}): Say => ({ ...sends.find(s => s.id === id)!.say, at, seen: true, ...more });
/** Already there when you arrive, newest first. */
export const past: Say[] = [
  get('rowan', '8:31', { seen: false }), get('moving', '8:22', { seen: false }), get('race', '7:58'), get('airs', '7:00', { id: 'aired', art: 'parallax-motel', text: 'Parallax Motel has a date', line: 'Season 2, 4 January', go: { kind: 'soon' } }), get('check', '5:12'), get('recap', 'Mon'), get('ana', 'Mon'), get('award', 'Sun', { id: 'owl', badge: { art: 'kestrel-station', shape: 'round' }, art: 'kestrel-station', text: 'Night owl', line: 'Five nights past midnight' })
];
export const ahead: { at: string; art: string; who?: string[]; text: string; line: string }[] = [
  { at: '9:00', art: 'kestrel-station', text: 'Kestrel Station airs', line: 'S3 E7' }, { at: 'Fri', art: 'low-sun', who: ['ana', 'devi'], text: 'Low Sun in cinemas', line: 'You’re going with Ana and Devi' }, { at: '4 Jan', art: 'parallax-motel', text: 'Parallax Motel returns', line: 'Season 2' }
];
