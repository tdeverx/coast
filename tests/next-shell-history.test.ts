import { expect, test } from 'bun:test';
import { compileRunes, componentScript, moduleUrl, svelteUrl } from './fixtures/ui-script';

type User = { id: string; role: string; access?: { libraryOnly: boolean } };
type Made = { stopped: boolean; unread: () => number };

/** The part of the shell that makes the history, on its own. */
async function shell() {
  const script = await componentScript('src/next/Shell.svelte');
  const part = script.match(/^ {2}let history: [\s\S]*?^ {2}\}\);$/m)![0];
  const url = moduleUrl(compileRunes(`import { flushSync, untrack } from '${new URL('index-client.js', svelteUrl)}';
    export const made = [];
    class History { constructor(ways) { this.stopped = false; this.unread = () => ways.news().unread; made.push(this); } stop() { this.stopped = true; } }
    const told = { by() {} }, go = () => {};
    let data = $state.raw({ user: undefined, unreadNotifications: 0, friendRequestCount: 0 });
    const user = $derived(data.user);
    export const now = (next) => { data = { friendRequestCount: 0, ...next }; flushSync(); };
    export const end = $effect.root(() => {\n${part}\n});`));
  return await import(url) as { made: Made[]; now: (data: { user?: User; unreadNotifications: number }) => void; end: () => void };
}

test('a look at the session keeps the history of whoever is there, so what came is said', async () => {
  const { made, now, end } = await shell();
  now({ user: { id: 'a', role: 'user' }, unreadNotifications: 0 });
  now({ user: { id: 'a', role: 'user' }, unreadNotifications: 1 });
  expect(made).toHaveLength(1);
  expect(made[0]!.stopped).toBe(false);
  expect(made[0]!.unread()).toBe(1);
  now({ user: { id: 'b', role: 'user' }, unreadNotifications: 0 });
  expect(made.map(({ stopped }) => stopped)).toEqual([true, false]);
  now({ user: { id: 'b', role: 'user', access: { libraryOnly: true } }, unreadNotifications: 0 });
  now({ unreadNotifications: 0 });
  expect(made.map(({ stopped }) => stopped)).toEqual([true, true]);
  end();
});
