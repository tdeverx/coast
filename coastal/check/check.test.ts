import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'bun:test';
import { LOW, PHONE, SIDE } from '../tokens/screen';
import { centreOf, iconsIn } from './centre';
import { looseNumbers, looseStyles, looseWaits } from './numbers';
import { checkFile, checkStyles, filledButtons, glassLists, greys, hiddenColours, idle, iconWeight, loneIcons, sameNames, swapsByHand } from './rules';

const tokens = new Set(['opacity-shade', 'space-gap', 'radius', 'radius-round', 'ink', 'motion', 'opacity-hover', 'text-body']);
const styles = (css: string) => checkStyles(css, tokens).length;
const file = (text: string, where: 'kit' | 'page', name = 'x.svelte') => checkFile(name, text, where, tokens).length;

test('tokens pass', () => {
  expect(styles('a { gap: var(--space-gap); color: var(--ink); border-radius: var(--radius-round); font: var(--text-body); opacity: 0; width: 100%; transition: background var(--motion), color var(--motion); }')).toBe(0);
});
test.each([
  'a { padding: 12px }', 'a { gap: 1rem }', 'a { color: #fff }', 'a { color: white }', 'a { background: rgb(0 0 0 / .5) }',
  'a { opacity: .2 }', 'a { z-index: 3 }', 'a { font-size: var(--ink) }', 'a { font: 700 14px Inter }', 'a { border-radius: 50% }', 'a { border-radius: var(--radius) }', 'a { corner-shape: squircle }',
  'a { transition: background 200ms }', 'a { transition: translate var(--motion) }', 'a { transition: opacity var(--motion) }', 'a { transition: all var(--motion) }', 'a { transition: background var(--motion), width var(--motion) }',
  'a { color: var(--made-up) }', '@media (max-width: 640px) { a { width: 100% } }', 'a { height: calc(100% - 3px) }',
  'a { box-shadow: var(--ink) }', 'a { width: 40% }',
])('%s fails', (css) => { expect(styles(css)).toBe(1); });

test('a page cannot carry styling', () => {
  expect(file('<Surface><Text>Fine</Text></Surface>', 'page')).toBe(0);
  expect(file('<Surface class="big" />', 'page')).toBe(1);
  expect(file('<Surface style="padding: 0" />', 'page')).toBe(1);
  expect(file('<div></div>', 'page')).toBe(1);
  expect(file('<Surface /><style>a { width: 100% }</style>', 'page')).toBe(1);
  expect(file('a { width: 100% }', 'page', 'x.css')).toBe(1);
});
test('the kit never imports the app', () => {
  expect(file("<script>import a from '#lib/a';</script>", 'kit')).toBe(1);
  expect(file("<script>import a from '../../src/a';</script>", 'kit')).toBe(1);
  expect(file("<script>import a from '../tokens/layers';</script>", 'kit')).toBe(0);
});
test('only the frame stacks', () => {
  expect(file('<div style:z-index={1}></div>', 'kit', 'elements/x.svelte')).toBe(1);
  expect(file('<div style:z-index={1}></div>', 'kit', 'layout/Frame.svelte')).toBe(0);
});
test('sizes are followed in one place', () => {
  expect(file('<script>const watch = new ResizeObserver(read);</script>', 'kit', 'layout/x.svelte')).toBe(1);
  expect(file('const watch = new ResizeObserver(read);', 'kit', 'materials/resized.ts')).toBe(0);
});
test('what a pointer is on is known in one place', () => {
  for (const own of ["<script>node.addEventListener('pointerenter', lift);</script>", '<button onpointerenter={lift}></button>', '<style>a:hover { opacity: var(--opacity-shade) }</style>']) expect(file(own, 'kit', 'layout/x.svelte')).toBeGreaterThan(0);
  expect(file("node.addEventListener('pointerenter', enter);", 'kit', 'materials/pointed.ts')).toBe(0);
});
test('nothing moves on its own', () => {
  const lines = ['<div transition:fade></div>', '<div in:fly={{ y: 8 }}></div>', "<script>import { fly } from 'svelte/transition';</script>", '<script>node.animate([], 200);</script>', '<script>requestAnimationFrame(go);</script>', "<script>node.style.transition = 'none';</script>"];
  for (const line of lines) expect(file(line, 'kit', 'layout/x.svelte')).toBe(1);
  expect(file('<div {@attach slide(() => open, "push")}></div>', 'kit', 'layout/x.svelte')).toBe(0);
  expect(file('requestAnimationFrame(go);', 'kit', 'materials/linked.svelte.ts')).toBe(0);
});
test('an icon is measured against the text beside it', () => {
  const tokens = (weight: number) => `--size-icon: 20px; --text-body: ${weight} 14px/1.4 var(--font);`;
  expect(iconWeight(tokens(650), 'stroke-width: 2.7;')).toBeCloseTo(1.18, 1);
  expect(iconWeight(tokens(800), 'stroke-width: 2.7;')).toBeLessThan(1);
  expect(iconWeight(tokens(400), 'stroke-width: 2.7;')).toBeGreaterThan(1.25);
  expect(iconWeight('', '')).toBeNaN();
});
test('nothing is a solid grey', () => {
  const bad = ['#b0b7c5', '#888', 'gray', 'color-mix(in srgb, var(--ink) 60%, var(--canvas))'];
  for (const value of bad) expect(greys(`:root { --muted: ${value}; }`)).toEqual(['--muted']);
  expect(greys(':root { --ink: #f1f3f7; --canvas: #000; --accent: #b3c6ff; --muted: color-mix(in srgb, currentColor var(--opacity-shade), transparent); }')).toEqual([]);
});
test('icons come from one library, through one piece', () => {
  const from = "<script>import { HomeIcon } from '@hugeicons/core-free-icons';</script>";
  expect(file(from, 'kit', 'elements/Icon.svelte')).toBe(0);
  expect(file(from, 'kit', 'elements/Media.svelte')).toBe(1);
  expect(file('<svg><path /></svg>', 'kit')).toBe(1);
  expect(file('<svg><path /></svg>', 'page')).toBeGreaterThan(0);
});
test('only the shimmer runs on its own, and only on its tokens', () => {
  const css = (time: string) => `a { animation: pass ${time} linear infinite; }`;
  const all = new Set([...tokens, 'motion-shimmer']);
  expect(checkStyles(css('var(--motion-shimmer)'), all, 'effects/Shimmer.svelte')).toHaveLength(0);
  expect(checkStyles(css('2s'), all, 'effects/Shimmer.svelte')).toHaveLength(1);
  expect(checkStyles(css('var(--motion-shimmer)'), all, 'elements/x.svelte')).toHaveLength(1);
});
test('what stands in glass changes in one way', () => {
  const inside = (text: string, material = 'material="glass"') => swapsByHand(`<Surface ${material}>${text}</Surface>`).length;
  const bad = ["<Icon name={on ? 'close' : 'left'} />", "<Text>{on ? 'On' : 'Off'}</Text>", '{#if on}<Text>On</Text>{:else}<Text>Off</Text>{/if}', '{#key name}<Text>{name}</Text>{/key}', '<Swap what={name} by="fade">{#snippet children(name)}<Text>{name}</Text>{/snippet}</Swap>', "<Surface><Text>{on ? 'On' : 'Off'}</Text></Surface>", "{#each names as name (name)}<Icon name={on ? 'close' : 'left'} />{/each}"];
  for (const text of bad) { expect(inside(text)).toBe(1); expect(inside(text, 'material={finish}')).toBe(1); }
  for (const text of bad.filter((text) => !/^<Surface|by="fade"/.test(text))) expect(inside(text, '')).toBe(0);
  expect(inside("<Swap what={on ? 'close' : 'left'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>")).toBe(0);
  expect(inside('{#if note}<Text>{note}</Text>{/if}')).toBe(0);
  expect(inside('{#if by}<Changing text={note} {by} />{:else}<Swap what={note}>{#snippet children(note)}<Text>{note}</Text>{/snippet}</Swap>{/if}')).toBe(0);
  expect(inside('{#if by}<Changing text={note} {by} />{:else}<Text>{note}</Text>{/if}')).toBe(1);
  expect(inside('{#if by}<Changing text={note} {by} />{:else}Off{/if}')).toBe(1);
});
test('text and icons let their ink through in one way', () => {
  for (const css of ['a { color: color-mix(in srgb, currentColor var(--opacity-hover), transparent) }', 'a { opacity: var(--opacity-shade) }']) expect(styles(css)).toBe(1);
  expect(styles('a { color: transparent }')).toBe(0);
  expect(file('<b data-ink="rest"></b>', 'kit')).toBe(1);
  expect(file("<b data-ink={'over'}></b>", 'kit')).toBe(1);
  expect(file('<b data-ink={inkOf(answer.steps)}></b><b data-ink={open && inkOf(answer.steps)}></b>', 'kit')).toBe(0);
  expect(file('<b data-share></b>', 'kit')).toBe(1);
});
test('every level of ink is a token', () => {
  const css = readFileSync(join(import.meta.dir, '../tokens/ink.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  expect([...css.matchAll(/[\d.]+(%|px|m?s)/g)].map(([found]) => found).filter((found) => !/^(0|100)%$/.test(found))).toEqual([]);
});
test('no piece picks the space at its own ends', () => {
  const piece = (css: string, name = 'elements/x.svelte') => checkFile(name, `<style>a { ${css} }</style>`, 'kit', new Set(['space-gap', 'space-tight'])).length;
  for (const css of ['padding: var(--space-gap)', 'padding: 0 var(--space-gap)', 'padding: 0 0 0 var(--space-gap)', 'padding-inline: var(--space-gap)', 'padding-right: var(--space-gap)']) expect(piece(css)).toBe(1);
  for (const css of ['padding: 0', 'padding: var(--space-tight) 0', 'padding-block: var(--space-gap)', 'padding: 0 0 var(--space-gap)']) expect(piece(css)).toBe(0);
  expect(piece('padding: var(--space-gap)', 'elements/Surface.svelte')).toBe(0);
});
test('comings and goings say which approved movement they run on', () => {
  expect(file('<b {@attach fade(() => shown)}></b>', 'kit')).toBe(1);
  for (const name of ['refocus', 'push', 'carry']) expect(file(`<b {@attach fade(() => id === shown, '${name}')}></b>`, 'kit')).toBe(0);
  const swap = (inside: string) => file(`<Swap what={a} by="fade">{#snippet children(a)}${inside}{/snippet}</Swap>`, 'kit');
  expect(swap('<img src={a} alt="" />')).toBe(0);
  for (const inside of ['<Text>{a}</Text>', '<div><img src={a} alt="" /><Text>{a}</Text></div>', '{@render page(a)}']) expect(swap(inside)).toBe(1);
  expect(file('<Swap what={a} by="push">{#snippet children(a)}<Text>{a}</Text>{/snippet}</Swap>', 'kit')).toBe(0);
});
test('whatever can be pressed answers in one way', () => {
  expect(file("<button type=\"button\" onclick={() => { if (a > b) go({ to: 1 }); }}>x</button>", 'kit')).toBe(1);
  expect(file("<button type=\"button\" {@attach answer.watch} onclick={() => { if (a > b) go({ to: 1 }); }}>x</button>", 'kit')).toBe(0);
  expect(file("<b></b><style>[data-answer='1'] { --steps: 1; }</style>", 'kit')).toBe(1);
  for (const css of ['a { color: var(--accent) }', 'a { background: color-mix(in srgb, var(--ink) var(--opacity-shimmer), transparent) }']) expect(styles(css)).toBe(1);
});
test('buttons beside each other keep their distance', () => {
  expect(file('<Stack across gap="nest"><Button label="a" /><Button label="b" /></Stack>', 'page')).toBe(1);
  expect(file('<Stack across gap="nest"><Icon name="play" /><Text>Play</Text></Stack><Stack across><Button label="a" /></Stack>', 'page')).toBe(0);
});

test('what is as long as what it says is never narrower than it is high', () => {
  for (const css of ['a { height: 100%; padding: 0 var(--space-gap); border-radius: var(--radius-round) }', 'a { min-width: 0; white-space: nowrap; padding: var(--space-gap); border-radius: var(--radius-round) }']) expect(styles(css)).toBe(1);
  for (const css of ['a { min-width: 100%; height: 100%; padding: 0 var(--space-gap); border-radius: var(--radius-round) }', 'a { height: 100%; border-radius: var(--radius-round) }', 'a { height: 100%; padding: 0 var(--space-gap) }']) expect(styles(css)).toBe(0);
  const surface = readFileSync(new URL('../elements/Surface.svelte', import.meta.url), 'utf8');
  expect(surface.match(/\n  \.inside \{([^}]*)\}/)?.[1]).toMatch(/min-width: var\(--height\);\s*min-height: var\(--height\);/);
});
test('a button without glass has no background', () => {
  const bad = ['<Button label="a" material="fill" onclick={go} />', '<Button label="a" material={sky ? \'clear\' : \'fill\'} menu={all} />', '<Surface onclick={go}>a</Surface>', '{#if a}<Surface material="fill" href="/a">a</Surface>{/if}'];
  for (const text of bad) expect(filledButtons(text)).toHaveLength(1);
  const good = ['<Button label="a" onclick={go} />', '<Button label="a" material="none" onclick={go} />', '<Button label="4K" material="fill" />', '<Surface>a</Surface>', '<Surface material="line" onclick={go}>a</Surface>'];
  for (const text of good) expect(filledButtons(text)).toHaveLength(0);
});

test('what is hidden keeps no background', () => {
  for (const css of ['visibility: hidden; background: var(--canvas);', 'background: var(--canvas); opacity: 0.5; visibility: hidden;']) expect(hiddenColours(`<p>a</p><style>.a { ${css} }</style>`)).toHaveLength(1);
  for (const css of ['visibility: hidden; opacity: 0; background: var(--canvas);', 'visibility: hidden;', 'background: var(--canvas);', 'visibility: hidden; background: none;']) expect(hiddenColours(`<style>.a { ${css} }</style>`)).toHaveLength(0);
});

test('an icon alone stands in a circle', () => {
  const bad = ['<Surface><Icon name="a" /></Surface>', '<Surface shape="round" onclick={go}><Swap what={a}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap></Surface>', '<Surface shape={wide ? "round" : "circle"}><Icon name="a" /></Surface>', '<div><Surface shape="pill">{#if a}<Icon name="a" />{/if}</Surface></div>'];
  for (const text of bad) expect(loneIcons(text)).toHaveLength(1);
  const good = ['<Surface shape="circle"><Icon name="a" /></Surface>', '<Surface shape="round"><Icon name="a" /><Text>b</Text></Surface>', '<Surface shape="round">{@render children()}</Surface>', '<Button bare icon="a" label="b" />', '<Surface />'];
  for (const text of good) expect(loneIcons(text)).toHaveLength(0);
});

test('no two files go by one name on a Mac', () => {
  expect(sameNames(['hub/Hub.svelte', 'hub/hub.svelte.ts'])).toHaveLength(1);
  expect(sameNames(['hub/Hub.svelte', 'hub/sidebar.svelte.ts', 'hub/hub.ts', 'search/Hub.svelte'])).toEqual([]);
});

test('a list of glass is a Lazy', () => {
  const row = '<Surface material="glass">x</Surface>';
  expect(glassLists(`{#each all as one (one.id)}${row}{/each}`).length).toBe(1);
  expect(glassLists(`{#each all as one (one.id)}<div>{#if one}${row}{/if}</div>{/each}`).length).toBe(1);
  expect(glassLists(`<Lazy items={all}>{#snippet children(one)}${row}{/snippet}</Lazy>`).length).toBe(0);
  expect(glassLists(`<Group>{#each all as one (one.id)}${row}{/each}</Group>`).length).toBe(0);
  expect(glassLists(`{#each all.slice(0, 3) as one (one.id)}${row}{/each}{#each ['a', 'b'] as one (one)}${row}{/each}`).length).toBe(0);
  expect(glassLists('{#each all as one (one.id)}<Surface>x</Surface>{/each}').length).toBe(0);
});

test('scripts and CSS mean the same screens', () => {
  const css = readFileSync(join(import.meta.dir, '../tokens/tokens.css'), 'utf8');
  const px = (name: string) => Number(css.match(new RegExp(`--${name}:\\s*([\\d.]+)px`))![1]);
  expect(css).toContain(`@media (max-width: ${PHONE}px)`);
  expect(css).toContain(`--size-hero: min(100svh, clamp(${LOW}px,`);
  expect(css).toContain('--width-side: calc(var(--size-panel) + 2 * var(--space-edge))');
  expect(px('size-panel') + 2 * px('space-edge')).toBe(SIDE);
});

test('what Safari only knows by its old name is written both ways', () => {
  expect(styles('a { user-select: none }')).toBe(1);
  expect(styles('a { user-select: none; -webkit-user-select: none }')).toBe(0);
});

test('what is said once is not said again by hand', () => {
  for (const css of ['a { text-overflow: ellipsis }', 'a { -webkit-line-clamp: 2 }', 'a { background: color-mix(in srgb, var(--ink) calc(var(--steps) * var(--opacity-hover)), transparent) }']) expect(styles(css)).toBe(1);
  expect(file('<script>let small = innerWidth <= 640;</script><b></b>', 'kit')).toBe(1);
  expect(file('<script>let left = innerWidth - 3;</script><b></b>', 'kit')).toBe(0);
});

test('an icon moves in a circle only where its weight and its gap to the rim both say so', () => {
  const of = (d: string) => centreOf([['path', { d }]], 2);
  expect(of('M4 4H20V20H4Z')).toEqual([0, 0]);
  // A triangle that points right goes right, one that points up goes up, and never more than one px.
  const [across, down] = of('M6 4L18 12L6 20Z');
  expect(across).toBeGreaterThan(0.5); expect(across).toBeLessThanOrEqual(1.2); expect(down).toBe(0);
  expect(of('M4 20L12 4L20 20Z')[1]).toBeLessThan(-0.5);
  // The weight of an arrow lies at its head, but it is as far from the rim on both sides.
  expect(of('M4 12H20M15 7L20 12L15 17')).toEqual([0, 0]);
  expect(centreOf([['circle', { cx: '7', cy: '12', r: '5', transform: 'matrix(-1 0 0 1 19 0)' }]], 2)).toEqual([0, 0]);
  expect(() => of('M4 4A2 2 0 0 1 8 8')).toThrow();
  expect(iconsIn('const icons = { play: PlayIcon,\n left: ArrowLeft01Icon } as const')).toEqual({ play: 'PlayIcon', left: 'ArrowLeft01Icon' });
});
test('a small control and the page without its edges are tokens', () => {
  for (const css of ['a { height: calc(var(--size-control) - 2 * var(--space-nest)) }', 'a { width: min(var(--size-panel), 100vw - 2 * var(--space-edge)) }']) expect(checkStyles(css, new Set(['size-control', 'space-nest', 'size-panel', 'space-edge'])).map(({ text }) => /by hand/.test(text))).toEqual([true]);
});
test('a size is never a token times something', () => {
  for (const css of ['a { width: calc(1.5 * var(--size-panel)) }', 'a { width: calc(var(--size-panel) * 1.25) }', 'a { width: calc(2 * var(--size-control)) }', 'a { width: calc(var(--size-panel) / 2) }', 'a { width: calc(var(--size-panel) / 3 + var(--space-gap)) }', 'a { --deep: 3 }', 'a { width: min(100%, 2 * var(--size-panel)) }']) expect(looseStyles(css).filter(({ why }) => !why)).toHaveLength(1);
  // Both sides, the middle, and a switch.
  for (const css of ['a { height: calc(var(--size-control) - 2 * var(--space-nest)) }', 'a { top: calc(var(--size-control) / 2) }', 'a { width: clamp(0px, (100vw - var(--reach-side)) * 1000, 100%) }', 'a { grid-area: 3 / 4 }', 'a { --open: 0 }', 'a { margin: calc(-1 * var(--space-nest)) }']) expect(looseStyles(css)).toHaveLength(0);
  expect(looseStyles('/* by hand: five stars */\na {\n  --deep: 3;\n}')[0]!.why).toBeUndefined();
  expect(looseStyles('a {\n  /* by hand: five stars */\n  --deep: 3;\n}')[0]!.why).toBe('five stars');
});
test('a wait or a distance in a script is a token', () => {
  for (const code of ['setTimeout(go, 150);', 'const LONG = 500;', 'if (Math.abs(x) > 45) go();', 'const steps = { a: -3 };']) expect(looseNumbers(code, false).filter(({ why }) => !why)).toHaveLength(1);
  for (const code of ['setTimeout(go, waits.pauses);', 'const half = width / 2;', 'x.toFixed(4);', 'let lines: 1 | 2 | 3;', 'list.slice(-3);', 'if (off < 0.01) stop();']) expect(looseNumbers(code, false)).toHaveLength(0);
  expect(looseNumbers('// by hand: a PIN has four digits\nconst places = 4;', false)[0]!.why).toBe('a PIN has four digits');
  expect(looseNumbers('<script lang="ts">let of = 5;</script>\n<p>{of > 7}</p>', true).map(({ line }) => line)).toEqual([1, 2]);
});
test('what stands in the head of a page is not something to look at', () => {
  expect(file('<svelte:head><title>{name} · Coast</title></svelte:head>', 'page')).toBe(0);
  expect(file('<title>x</title>', 'page')).toBe(1);
});
test('a page has no wait of its own', () => {
  for (const code of ['setTimeout(go, 150);', 'const LONG = 500; setTimeout(go, LONG);']) expect(looseWaits(code, false).filter(({ why }) => !why)).toHaveLength(1);
  for (const code of ['setTimeout(go, waits.pauses);', 'setTimeout(go, lasts.brief * 1000);', 'setTimeout(go);', 'setTimeout(go, 0);', 'setInterval(ask, 30_000);', 'const many = 20;']) expect(looseWaits(code, false)).toHaveLength(0);
  expect(looseWaits('// by hand: the server needs it\nsetTimeout(go, 4000);', false)[0]!.why).toBe('the server needs it');
});
test('a piece gives itself no name that is never read, and no other value to a token', () => {
  const css = (body: string) => new Map([['elements/x.svelte', `<style>a { ${body} }</style>`]]);
  expect(idle(css('--far: 1; width: var(--far)'), [])).toHaveLength(0);
  expect(idle(css('--far: 1'), [])).toHaveLength(1);
  expect(idle(css('--size-control: 1px; width: var(--size-control)'), ['size-control'])).toHaveLength(1);
  expect(idle(css('--ink: var(--danger); color: var(--ink)'), ['ink'])).toHaveLength(0);
});
test('a page comes in through a door', () => {
  expect(file("<script>import { a } from '../../coastal';import { b } from '../../coastal/tools';import { c } from '../../coastal/apart';</script>", 'page')).toBe(0);
  expect(file("<script>import a from '../../coastal/layout/Bar.svelte';</script>", 'page')).toBe(1);
  expect(file('const note = { stays: 4 };', 'page', 'x.ts')).toBe(1);
});

test('a drawing of a Graph says where its parts lie, and still takes its look from the tokens', () => {
  const part = '<svg><path d="M0 0" /></svg><span style:left="{x}px" style:--n={n}></span>', loud = '<span style:color="red"></span>';
  const said = (file: string, text: string) => checkFile(file, text, 'kit', new Set(['ink'])).map((one) => one.text);
  expect(said('graphs/Wall.svelte', part)).toEqual([]);
  expect(said('elements/Tile.svelte', part)).toHaveLength(3);
  expect(said('graphs/Wall.svelte', loud)).toHaveLength(1);
  expect(said('graphs/Wall.svelte', '<style>.a { color: #ff0000; gap: 13px; }</style>').length).toBeGreaterThan(1);
});
