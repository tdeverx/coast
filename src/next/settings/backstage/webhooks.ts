// The webhooks of the server as an admin fills them in: what each kind asks for, and what goes to Coast. Pure, so it can be tested.
import type { IconName } from 'coastal';
import type { Format, NewsKind, Webhook } from '#lib/webhooks/model.js';

export type Hook = { name: string; format: Format; address: string; secret: string; home: boolean; kinds: NewsKind[] };
type Kind = { value: Format; label: string; icon: IconName; hint: string; /** What its key is called, if it takes one. */ key?: string; needs?: true; /** It can stand in your own home. */ home?: true };
export const formats: Kind[] = [
  { value: 'discord', label: 'Discord', icon: 'chat', hint: 'https://discord.com/api/webhooks/…' },
  { value: 'ntfy', label: 'ntfy', icon: 'bell', hint: 'https://ntfy.sh/your-topic', key: 'Access token', home: true },
  { value: 'gotify', label: 'Gotify', icon: 'bell', hint: 'https://gotify.example.com', key: 'App token', needs: true, home: true },
  { value: 'home-assistant', label: 'Home Assistant', icon: 'home', hint: 'https://…/api/webhook/…', home: true },
  { value: 'other', label: 'Something else', icon: 'link', hint: 'https://', key: 'Signing key', home: true },
];
export const formatOf = (format: Format) => formats.find(({ value }) => value === format)!;
export const news: { value: NewsKind; label: string; icon: IconName; line: string }[] = [
  { value: 'arrivals', label: 'New movies and shows', icon: 'film', line: 'From every library on the server' },
  { value: 'requests', label: 'New requests', icon: 'ticket', line: 'That wait for an answer' },
  { value: 'trouble', label: 'What needs an admin', icon: 'warning', line: 'Failed jobs, backups, access' },
];
export const blank = (): Hook => ({ name: 'Discord', format: 'discord', address: '', secret: '', home: false, kinds: news.map(({ value }) => value) });
/** Another kind brings its own name, unless someone wrote one. What was typed for the other is not for this one. */
export const turned = (hook: Hook, format: Format): Hook => ({ ...hook, format, name: !hook.name.trim() || hook.name === formatOf(hook.format).label ? formatOf(format).label : hook.name, secret: '', home: !!formatOf(format).home && hook.home });
export const good = ({ name, format, address, secret }: Hook) => !!name.trim() && /^https?:\/\/[^/\s]+/.test(address.trim()) && (!formatOf(format).needs || !!secret.trim());
export const bodyOf = ({ name, format, address, secret, home, kinds }: Hook) => ({ name: name.trim(), format, address: address.trim(), ...(secret.trim() && { secret: secret.trim() }), home, kinds });
/** Only what was typed goes along: what Coast keeps secret never comes back. */
export const changesOf = ({ address, secret, home }: Pick<Hook, 'address' | 'secret' | 'home'>, before: Pick<Webhook, 'home'>) => ({ ...(address.trim() && { address: address.trim() }), ...(secret.trim() && { secret: secret.trim() }), ...(home !== before.home && { home }) });
export const stateOf = ({ on, wrong }: Pick<Webhook, 'on' | 'wrong'>) => (!on ? 'Paused' : wrong ? 'Needs a look' : 'On');
