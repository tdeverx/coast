<!-- A profile to stick things on, sheets of stickers made from a library by rules alone, and a page with all of them. What is stuck stays, also after a reload. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Avatar, Button, Cell, Dock, Frame, Page, Section, Segmented, Stack, Text } from '../../coastal';
  import { people } from '../hub/people';
  import back from '../collecting/art/ring-road-wide.webp?url';
  import { Stickers } from './scene.js';
  import { artOf, kindOf, kinds, sheetOf, type Kind, type Library, type Stuck } from './sheets';
  import { sound } from './sound.js';

  const { library }: { library: Library } = $props();
  const me = people[1]!, key = 'coast-library-stickers-1', { titles, count, times, models } = library, media = [...new Set(titles.map(({ medium }) => medium))];
  // A few are there already, so the first one of yours has something to land on.
  const places = [[-0.4, 0.3, 0.14], [-0.31, 0.2, -0.2], [-0.4, 0.04, -0.12], [-0.22, 0.32, 0.1], [-0.2, 0.08, 0.2], [-0.3, -0.06, 0.05]] as const, wanted: [Kind, string][] = [['thing', 'plain'], ['print', 'shiny'], ['pixel', 'glow'], ['number', 'glitter'], ['popout', 'holo'], ['shape', 'gold']];
  const narrow = matchMedia('(max-width: 760px)'), low = [[-0.3, 0.02, 0.14], [0.02, 0.03, -0.2], [0.32, 0.0, -0.12], [0.3, 0.2, 0.1], [-0.12, -0.08, 0.2], [0.2, -0.1, 0.05]] as const;
  const before = (): Stuck[] => wanted.flatMap(([kind, finish], i) => { const from = titles.map((title, at) => ({ title, at })).filter(({ title }) => title.kinds.includes(kind)), one = from[(i * 17 + 5) % from.length], spot = (narrow.matches ? low : places)[i]!; return one ? [{ id: `${one.at}/${kind}`, finish, x: spot[0], y: spot[1], turn: spot[2] }] : []; });
  const kept = (): Stuck[] => { try { const all = JSON.parse(localStorage.getItem(key) ?? 'null'); if (Array.isArray(all)) return all.filter((one) => typeof one?.id === 'string' && titles[Number(one.id.split('/')[0])]?.kinds.includes(kindOf(one.id)) && [one.x, one.y, one.turn].every(Number.isFinite)); } catch { /* none, then */ } return before(); };
  const stuck = kept(), good = titles.map((_, at) => at).filter((at) => titles[at]!.kinds.includes('art') && titles[at]!.kinds.includes('cutout'));

  let many = $state(stuck.length), hand = $state(false), loud = $state(true), dark = $state(false), finish = $state('mixed'), view = $state('wall');
  // A title at random, never one that was just there.
  let seen: number[] = [];
  const draw = (medium?: string) => { const all = titles.map((_, at) => at).filter((at) => !medium || titles[at]!.medium === medium); let left = all.filter((at) => !seen.includes(at)); if (!left.length) { seen = seen.filter((at) => !all.includes(at)); left = all; } const at = left[Math.floor(Math.random() * left.length)]!; seen.push(at); return sheetOf(library, at); };
  const start = good[3] ?? 0, next = good[1] ?? 1; seen.push(start, next);
  const stickers = new Stickers({ first: [sheetOf(library, start), sheetOf(library, next)], more: () => draw(), art: artOf(library), stuck, told: (now) => { many = now.stuck.length; hand = now.hand; try { localStorage.setItem(key, JSON.stringify(now.stuck)); } catch { /* not kept, then */ } } });
  const hush = () => { loud = !loud; sound.on = loud; };
  const lights = () => { dark = !dark; stickers.dark(dark); };
  const open = (at: number) => { view = 'wall'; seen.push(at); void stickers.bring(sheetOf(library, at)); };
  let small = $state(narrow.matches);
  onMount(() => { const hear = () => (small = narrow.matches); narrow.addEventListener('change', hear); return () => narrow.removeEventListener('change', hear); });

  const views = [{ value: 'wall', label: 'Stick' }, { value: 'all', label: 'See all' }];
  const finishes = [['mixed', 'Mixed'], ['plain', 'Plain'], ['shiny', 'Shiny'], ['holo', 'Holo'], ['glitter', 'Glitter'], ['gold', 'Gold'], ['glow', 'Glow']].map(([value, label]) => ({ value: value!, label: label! }));
  const shown = kinds.map(([kind, name, says]) => ({ kind, name, says, of: titles.flatMap((title, at) => (title.kinds.includes(kind) ? [{ title, at, i: title.kinds.indexOf(kind) }] : [])) }));
  const poor = titles.map((title, at) => ({ title, at })).filter(({ title }) => title.poor), done = count.cover + count.wide, seconds = (ms: number) => (ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`);
</script>

{#snippet still(from: string, name: string, i: number, across: number, all: number)}{@const rows = Math.ceil(all / across)}<div class="one still" role="img" aria-label={name} title={name} style:background-image={`url(${from})`} style:background-size={`${across * 100}% ${rows * 100}%`} style:background-position={`${((i % across) * 100) / (across - 1)}% ${rows > 1 ? (Math.floor(i / across) * 100) / (rows - 1) : 0}%`}></div>{/snippet}
{#snippet content()}
  <div class="wall" class:dark class:away={view !== 'wall'}>
    <div class="moves">
      <img src={back} alt="" />
      <div class="hands" role="application" aria-label={`Your profile with ${many} stickers on it. Pull one off the sheet and drop it here`} {@attach (host: HTMLElement) => stickers.on(host)}></div>
    </div>
    <div class="who" class:hand><Stack gap="nest"><div class="face"><Avatar name={me.name} art={me.face} size="fill" /></div><Text as="h1" role="hero">{me.name}</Text><Text quiet>{many === 1 ? '1 sticker, there for good' : many ? `${many} stickers, there for good` : 'Nothing stuck here yet'}</Text></Stack></div>
  </div>
  {#if view === 'all'}
    <Page>
      {#each shown as { kind, name, says, of }, n (kind)}
        <Section title={name} mark={String(n + 1)} steps>
          {#snippet end()}<Text quiet>{says} {seconds(times[kind])} each.</Text>{/snippet}
          {#each of as { title, at, i } (at)}<button class="one" style:background-image={`url(${at}.webp)`} style:background-size={`400% ${Math.ceil(title.kinds.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${title.kinds.length > 4 ? Math.floor(i / 4) * 100 / (Math.ceil(title.kinds.length / 4) - 1) : 0}%`} aria-label={`${title.name}, open its sheet`} title={title.name} onclick={() => open(at)}></button>{/each}
        </Section>
      {/each}
      <Section title="Ready-made cutouts" mark={String(library.ready.length)} steps high={2}>
        {#snippet end()}<Text quiet>Your Jellyfin has one for 989 of 1,814 movies and 18 of 964 shows. These are {library.ready.length} of them.</Text>{/snippet}
        {#each library.ready as name, i (i)}{@render still('ready.webp', name, i, 8, library.ready.length)}{/each}
      </Section>
      <Section title="The same, without the name" mark={String(library.who.length)} steps>
        {#snippet end()}<Text quiet>Where the name stands apart from who is on it, it comes off by itself.</Text>{/snippet}
        {#each library.who as name, i (i)}{@render still('who.webp', name, i, 10, library.who.length)}{/each}
      </Section>
      <Section title={`Our own, for the rest: ${done} of ${count.covers}`} steps high={2}>
        {#snippet end()}<Text quiet>{count.cover} from the cover, {count.wide} more from the wide picture behind the title.</Text>{/snippet}
        {#each library.clean as name, i (i)}{@render still('clean.webp', name, i, 10, library.clean.length)}{/each}
      </Section>
      <Section title="Not clean enough, so no cutout" steps>
        {#snippet end()}<Text quiet>{count.why.map(([why, n]) => `${why} ${n}`).join(', ')}.</Text>{/snippet}
        {#each library.failed as [name, why], i (i)}<div class="told"><div class="one still" role="img" aria-label={name} title={name} style:background-image="url(failed.webp)" style:background-size="1000% 200%" style:background-position={`${(i % 10) * 100 / 9}% ${Math.floor(i / 10) * 100}%`}></div><Text role="small" quiet>{why}</Text></div>{/each}
      </Section>
      {#each poor as { title, at } (at)}
        <Section title={title.name} steps>
          {#snippet end()}<Text quiet>{title.medium}, no artwork at all</Text>{/snippet}
          {#each title.kinds as kind, i (kind)}<button class="one" style:background-image={`url(${at}.webp)`} style:background-size={`400% ${Math.ceil(title.kinds.length / 4) * 100}%`} style:background-position={`${(i % 4) * 100 / 3}% ${title.kinds.length > 4 ? Math.floor(i / 4) * 100 / (Math.ceil(title.kinds.length / 4) - 1) : 0}%`} aria-label={`${kinds.find(([k]) => k === kind)![1]}, open its sheet`} onclick={() => open(at)}></button>{/each}
        </Section>
      {/each}
      <Section title="What it would take on your server" list="whole">
        <Stack gap="nest">
          <Text as="p" role="read" long>Ready-made cutouts cost nothing to find: they are already on your server, from Jellyfin’s Fanart plugin as far as I can tell. The rest is plain drawing: {seconds(Object.values(times).reduce((a, b) => a + b, 0))} for all thirteen kinds of one title, done once and kept. This page’s were drawn in a browser. The app could do the same, or the server with @napi-rs/canvas (MIT). It also needs 15 free typefaces (Open Font License or Apache).</Text>
          <Text as="p" role="read" long>Only titles without a ready-made one need cutting: two small models and a program to run them. BiRefNet Lite (MIT, 192 MB) took {models[0].toFixed(1)} s a picture and IS-Net (Apache 2.0, 88 MB) {models[1].toFixed(1)} s, on four cores of the cloud computer I work on. I didn’t try it on your Mac mini. ONNX Runtime runs them (MIT). A third, PaddleOCR (Apache 2.0, 5 MB), finds lettering in a fifth of a second.</Text>
          <Text as="p" role="read" long>A cutout only counts when both models see the same figure, its edge is sharp, no lettering runs across it, and the cover doesn’t cut it off. A few of the {done} that passed still look wrong to me, such as a heart with a piece of lettering on it. They are left in, so you see what the rule really does.</Text>
        </Stack>
      </Section>
    </Page>
  {/if}
{/snippet}
{#snippet printed()}<Segmented label="What they are printed on" options={finishes} bind:value={finish} onchange={(value) => stickers.print(value === 'mixed' ? undefined : value)} />{/snippet}
{#snippet pick()}{#each media as medium (medium)}<Cell label={medium} onclick={() => { void stickers.bring(draw(medium)); }} />{/each}{/snippet}
{#snippet bar()}
  <Dock at="top">
    {#snippet start()}<Stack across><Segmented label="What to look at" options={views} bind:value={view} /></Stack>{/snippet}
    {#snippet end()}{#if view === 'wall'}<Stack across gap="nest"><Button icon="shuffle" bare={small} label="Another title" menu={pick} /><Button icon="moon" bare label={dark ? 'Lights on' : 'Lights off'} pressed={dark} onclick={lights} /><Button icon={loud ? 'volume' : 'muted'} bare label={loud ? 'Sound off' : 'Sound on'} onclick={hush} /><Button icon="refresh" bare label="Empty the wall" onclick={() => stickers.clear()} /></Stack>{/if}{/snippet}
    {#snippet beside()}{/snippet}
    {#snippet under()}{#if view === 'wall' && small}{@render printed()}{/if}{/snippet}
  </Dock>
  {#if view === 'wall' && !small}<Dock at="bottom" wide><div class="foot">{@render printed()}</div></Dock>{/if}
{/snippet}

<Frame {content} {bar} />

<style>
  .wall { position: relative; height: 100svh; overflow: hidden; isolation: isolate; user-select: none; -webkit-user-select: none; }
  .wall.away { position: fixed; inset: 0; visibility: hidden; }
  .moves, .hands { position: absolute; inset: 0; }
  .hands { touch-action: none; pointer-events: auto; }
  .away .hands { pointer-events: none; }
  img { position: absolute; inset: calc(-1 * var(--space-nest)); width: calc(100% + 2 * var(--space-nest)); height: calc(100% + 2 * var(--space-nest)); object-fit: cover; pointer-events: none; transition: opacity var(--motion); }
  .dark img { opacity: var(--opacity-hover); }
  .who { position: absolute; left: var(--space-edge); bottom: calc(var(--space-section) + var(--size-control)); pointer-events: none; transition: opacity var(--motion); }
  /* A name has to be read on a wall full of stickers, so there is shade under it. */
  .who::before { content: ''; position: absolute; z-index: -1; inset: calc(-1 * var(--space-section)); inset-inline-end: calc(-2 * var(--space-section)); background: radial-gradient(closest-side at 40% 50%, var(--fill-shade) 60%, transparent); }
  .who.hand, .dark .who { opacity: var(--opacity-off); }
  .face { width: var(--size-dial); height: var(--size-dial); }
  .foot { display: flex; justify-content: center; pointer-events: none; }
  .foot > :global(*) { pointer-events: auto; }
  .one { flex: none; width: var(--size-card); height: var(--size-card); padding: 0; border: 0; border-radius: var(--radius); background: no-repeat; cursor: pointer; }
  .one.still { cursor: default; }
  .one:focus-visible { outline: var(--size-line) solid var(--ink); }
  .told { flex: none; text-align: center; }
  @media (max-width: 760px) { .who { top: calc(2 * var(--space-section) + 2 * var(--size-control)); bottom: auto; } }
</style>
