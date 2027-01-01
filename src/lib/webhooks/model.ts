// Where the news of this server can go outside of Coast, and which news there is. Only what is about the whole server, never what one person does.
export const formats = ['discord', 'ntfy', 'gotify', 'home-assistant', 'other'] as const;
export type Format = (typeof formats)[number];
export const newsKinds = ['arrivals', 'requests', 'trouble'] as const;
export type NewsKind = (typeof newsKinds)[number];
/** One as an admin sees it. The address and the key can let anyone write there, so only the name of the server comes back. */
export type Webhook = {
  id: string; name: string; format: Format; host: string; hasSecret: boolean;
  /** It may be on the network of this server. */
  home: boolean;
  on: boolean; kinds: NewsKind[]; sentAt: string | null;
  /** Why the last one did not get there. */
  wrong: string | null;
};
/** What the news is, before it is written the way someone takes it. `path` leads to it in Coast. */
export type News = { kind: NewsKind | 'test' | 'automation'; title: string; lines: string[]; path: string };
