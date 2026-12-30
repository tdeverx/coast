// What each step of the way in asks for, line by line. What it says goes to Coast under the same names.
import type { ComponentProps } from 'svelte';
import type { Cell, Field } from 'coastal';
import { ticketCode } from '#lib/auth/invites.js';

export type StepId = 'how' | 'door' | 'address' | 'password' | 'code' | 'second' | 'recovery' | 'link' | 'invite' | 'you' | 'safe' | 'choose' | 'picture' | 'pack' | 'titles' | 'library' | 'email' | 'ready' | 'claim' | 'claimed' | 'bringing' | 'waits' | 'scan';
export type Key = 'username' | 'to' | 'password' | 'again' | 'recovery' | 'invite' | 'nickname' | 'tmdb' | 'address' | 'jellykey' | 'theirs' | 'theirpass' | 'host' | 'from' | 'hostname' | 'hostpass' | 'pin';
export type Entry = { key: Key; label: string; icon: ComponentProps<typeof Cell>['icon'] } & Pick<ComponentProps<typeof Field>, 'kind' | 'autocomplete' | 'placeholder' | 'length'> & { /** It may stay empty, and says so for as long as it is. */ optional?: true };

const username: Entry = { key: 'username', label: 'Username', icon: 'atSign', autocomplete: 'username', length: 32 };
const password: Entry = { key: 'password', label: 'Password', icon: 'key', kind: 'password', autocomplete: 'current-password' };
const fresh: Entry[] = [{ ...password, autocomplete: 'new-password' }, { ...password, key: 'again', label: 'Again', icon: 'check', autocomplete: 'new-password' }];

export const entries: Partial<Record<StepId, Entry[]>> = {
  // The browser offers a passkey right in this field, where it can.
  door: [{ ...username, label: 'Username or email', autocomplete: 'username webauthn' as Entry['autocomplete'], length: 254 }, password],
  address: [{ key: 'to', label: 'Username or email', icon: 'user', autocomplete: 'username', length: 254 }],
  password: [password],
  recovery: [{ key: 'recovery', label: 'Recovery code', icon: 'ticket', autocomplete: 'off' }],
  invite: [{ key: 'invite', label: 'Invite', icon: 'ticket', autocomplete: 'off', placeholder: 'The link or its code' }],
  you: [username, { key: 'nickname', label: 'Nickname', icon: 'smile', optional: true, autocomplete: 'nickname', length: 60 }],
  choose: fresh,
  titles: [{ key: 'tmdb', label: 'API key', icon: 'key', kind: 'password', autocomplete: 'off' }],
  email: [{ key: 'host', label: 'Mail server', icon: 'mail', autocomplete: 'off', placeholder: 'smtp.example.com' }, { key: 'from', label: 'Sends from', icon: 'mail', kind: 'email', autocomplete: 'off' },
    { key: 'hostname', label: 'Username', icon: 'atSign', optional: true, autocomplete: 'off' }, { key: 'hostpass', label: 'Password', icon: 'key', kind: 'password', optional: true, autocomplete: 'off' }],
};
/** A new server asks for all of it at once. */
export const owner: Entry[] = [username, ...fresh];
/** Someone who had a profile in a home. The PIN is for the others there. */
export const claimed: Partial<Record<StepId, Entry[]>> = { you: [username], choose: [...fresh, { key: 'pin', label: 'PIN', icon: 'shield', kind: 'password', optional: true, placeholder: 'Optional, four digits', autocomplete: 'off', length: 4 }] };
/** The Jellyfin of a new server, and someone's own account in one that is connected. */
export const servers: Entry[] = [{ key: 'address', label: 'Address', icon: 'globe', kind: 'url', autocomplete: 'off', placeholder: 'http://192.168.1.10:8096' }, { key: 'jellykey', label: 'API key', icon: 'key', kind: 'password', autocomplete: 'off' }];
export const theirs: Entry[] = [{ key: 'theirs', label: 'Username', icon: 'atSign', autocomplete: 'off' }, { key: 'theirpass', label: 'Password', icon: 'key', kind: 'password', optional: true, autocomplete: 'off' }];
export const blank = (): Record<Key, string> => ({ username: '', to: '', password: '', again: '', recovery: '', invite: '', nickname: '', tmdb: '', address: '', jellykey: '', theirs: '', theirpass: '', host: '', from: '', hostname: '', hostpass: '', pin: '' });
/** An invite as people paste it: the whole link, or only the code out of it, or the short one from its ticket. */
export const inviteOf = (typed: string) => /(?:^|[#&?](?:invite|code)=)([A-Za-z0-9_-]{43})$/.exec(typed.trim())?.[1] ?? ticketCode(typed);
/** A mail server as people write it, with a port when it is not the usual one. The usual ones say how it keeps letters private. */
export function mailServer(typed: string) {
  const [, host = typed.trim(), port] = /^(.+?):(\d{1,5})$/.exec(typed.trim()) ?? [], at = Number(port ?? 465);
  return { host, port: at, security: at === 465 ? 'tls' as const : at === 25 ? 'none' as const : 'starttls' as const };
}
/** An address inside the house, which Coast only calls when it is told that it may. */
export function atHome(typed: string) {
  let host = '';
  try { host = new URL(typed.trim()).hostname; } catch { return false; }
  if (!/^\d+(?:\.\d+){3}$/.test(host)) return !host.includes('.') || /\.(?:local|lan|home|internal|home\.arpa)$/.test(host);
  return /^(?:10|127|192\.168|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])|169\.254)\./.test(host);
}
