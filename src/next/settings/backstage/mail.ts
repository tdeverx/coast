// The mail server Coast sends its letters through, as an admin fills it in. Pure, so it can be tested.
import type { MailSettings } from '#lib/server/mail/index.server.js';

export type Post = { host: string; port: string; security: MailSettings['security']; username: string; password: string; from: string; to: string };
/** What `GET admin/mail` says. `address`: Coast knows where it is, so its letters can carry links. */
export type Mail = { settings: MailSettings | null; address: boolean };

export const securities: { value: Post['security']; label: string; line: string; port: string }[] = [
  { value: 'tls', label: 'TLS', line: 'Port 465', port: '465' }, { value: 'starttls', label: 'STARTTLS', line: 'Port 587', port: '587' },
  { value: 'none', label: 'None', line: 'Only on your own network', port: '25' },
];
export const written = (settings: MailSettings | null, you = ''): Post => ({ host: settings?.host ?? '', port: String(settings?.port ?? 465), security: settings?.security ?? 'tls', username: settings?.username ?? '', password: '', from: settings?.from ?? '', to: you });
/** Another way to keep it private brings its own port, unless someone wrote one of their own. */
export const secured = (post: Post, security: Post['security']): Post => ({ ...post, security, port: securities.some(({ port }) => port === post.port) ? securities.find(({ value }) => value === security)!.port : post.port });
const address = /^[^\s@]+@[^\s@]+$/;
/** The password stays while it is still for the same server and the same name there. */
export const keeps = (post: Post, settings: MailSettings | null) => !!settings?.hasPassword && settings.host === post.host.trim().toLowerCase() && settings.username === post.username.trim();
export const good = (post: Post, settings: MailSettings | null) => !!post.host.trim() && /^\d{1,5}$/.test(post.port) && Number(post.port) >= 1 && Number(post.port) <= 65535 && address.test(post.from.trim()) && address.test(post.to.trim())
  && (!post.username.trim() || !!post.password || keeps(post, settings));
export const bodyOf = ({ host, port, security, username, password, from, to }: Post) => ({ host: host.trim(), port: Number(port), security, username: username.trim(), ...(password && { password }), from: from.trim(), to: to.trim() });
