import { expect, test } from 'bun:test';
import { compileModule } from 'svelte/compiler';
// @ts-expect-error Svelte's internal rune test runtime has no public declarations.
import * as runtime from 'svelte/internal/client';

// The real shelf, without its cards and its sentence: only what it asks for and when.
const source = (await Bun.file(new URL('../src/next/library/shelf.svelte.ts', import.meta.url)).text()).replace(/^import .*$/gm, '');
const compiled = compileModule(new Bun.Transpiler({ loader: 'ts' }).transformSync(`
class ApiError extends Error {}
class Cards { want() {} has() { return true; } at() {} stop() {} }
const api = async () => ({}), inOrder = (all) => all, asksWhere = (said) => said.sort === 'where', answer = {}, atPart = () => 0, lotsOf = () => [], plain = { which: 'here' };
${source}`), { filename: 'shelf-test.svelte.js', generate: 'client' }).js.code
  .replaceAll('svelte/internal/client', import.meta.resolve('svelte/internal/client'));
const { Shelf } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

for (const first of ['say', 'load'] as const) test(`what someone keeps is asked for once while the page opens, and again when all of it is: ${first} first`, async () => {
  let asked = 0, fails = false, answers!: () => void;
  const known = { titles: [{ id: 'a' }] };
  let shelf: any;
  const stop = runtime.effect_root(() => { shelf = new Shelf({ kind: 'show', read: () => new Promise((done) => { answers = () => done(known); }), kept: async () => { asked += 1; if (fails) throw new Error('away'); return known; } }); });
  const says = () => shelf.say({ which: 'kept' });
  try {
    fails = true;
    if (first === 'say') says();
    const opens = shelf.load();
    if (first === 'load') says();
    fails = false;
    answers(); await opens;
    // The one that failed is asked for again, the next one is not asked twice.
    expect(asked).toBe(2);
    const again = shelf.load(); answers(); await again;
    expect(asked).toBe(3);
  } finally { stop(); }
  const next = runtime.effect_root(() => { asked = 0; shelf = new Shelf({ kind: 'show', read: async () => known, kept: async () => { asked += 1; return known; } }); });
  try {
    if (first === 'say') says();
    const opens = shelf.load();
    if (first === 'load') says();
    await opens;
    expect(asked).toBe(1);
  } finally { next(); }
});
