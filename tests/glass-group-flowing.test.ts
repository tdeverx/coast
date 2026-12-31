import { expect, test } from 'bun:test';
// @ts-expect-error Svelte's internal rune test runtime has no public declarations.
import * as runtime from 'svelte/internal/client';
import { compileRunes, componentScript, moduleUrl } from './fixtures/ui-script';

const line = (source: string, found: RegExp) => {
  const text = source.match(found)?.[0];
  if (!text) throw new Error(`No ${found} in the source`);
  return text;
};
const group = await componentScript('coastal/materials/liquid-glass/GlassGroup.svelte');
const surface = await Bun.file(new URL('../coastal/materials/liquid-glass/control-surface.svelte.ts', import.meta.url)).text();
const { create } = await import(moduleUrl(compileRunes(`import { untrack } from ${JSON.stringify(import.meta.resolve('svelte/internal/client'))};
  export function create() {
    ${line(group, /let near = \$state.*;/)}
    const group = { ${line(group, /^ *flowing\(\) \{.*\},$/m)} };
    let joins = $state(true), runs = 0;
    ${line(surface, /\$effect\(\(\) => \(joins \? group.*;/).replace('=> (', '=> (runs += 1, ')}
    return { get flowing() { return flowing; }, get runs() { return runs; }, join(on) { joins = on; } };
  }`)));

test('a control that joins its group is counted once, and leaves with it', () => {
  let control!: { readonly flowing: number; readonly runs: number; join(on: boolean): void };
  const stop = runtime.effect_root(() => { control = create(); });
  runtime.flush();
  expect([control.flowing, control.runs]).toEqual([1, 1]);
  control.join(false); runtime.flush();
  expect([control.flowing, control.runs]).toEqual([0, 2]);
  control.join(true); runtime.flush();
  expect([control.flowing, control.runs]).toEqual([1, 3]);
  stop();
  expect(control.flowing).toBe(0);
});
