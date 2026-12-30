import { expect, test } from 'bun:test';
import { compileModule } from 'svelte/compiler';
// @ts-expect-error Svelte's internal rune test runtime has no public declarations.
import * as runtime from 'svelte/internal/client';

// The real `runningOf`, over parts small enough to follow: what they work out by themselves is what froze.
const source = (await Bun.file(new URL('../src/next/settings/backstage/running.svelte.ts', import.meta.url)).text()).replace(/^import .*$/gm, '');
const compiled = compileModule(new Bun.Transpiler({ loader: 'ts' }).transformSync(`
class Kept { said = $state(0); view = $derived(this.said * 2); }
class Server { said = $state(0); config = $derived(this.said * 2); }
class Watching {}
class Works {}
const parts = [], lineOf = () => undefined;
${source}`), { filename: 'running-test.svelte.js', generate: 'client' }).js.code
  .replaceAll('svelte/internal/client', import.meta.resolve('svelte/internal/client'));
const { runningOf } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('what Backstage knows goes on after the page that asked first is closed', () => {
  const hub = {};
  let running: any;
  const close = runtime.effect_root(() => { runtime.render_effect(() => { running = runningOf(hub); void running.kept.view; void running.settings.config; }); });
  runtime.flush();
  close();
  running.kept.said = 4;
  running.settings.said = 5;
  const again = runtime.effect_root(() => { runtime.render_effect(() => { expect(runningOf(hub)).toBe(running); expect(running.kept.view).toBe(8); expect(running.settings.config).toBe(10); }); });
  try { runtime.flush(); expect(running.kept.view).toBe(8); expect(running.settings.config).toBe(10); }
  finally { again(); }
});
