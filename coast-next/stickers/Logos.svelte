<!-- The logo sticker: five subtle takes, what every theme is made of, a place to mix them, and below that the drawn borders and the eight louder takes from before. Borders and takes are pictures drawn beforehand; the mix is drawn here, by the same code. -->
<script lang="ts">
  import { Button, Page, Section, Segmented, Stack, Text } from '../../coastal';
  import { byEra, called, edges, moods } from './borders.js';
  import { logo } from './logo.js';
  import { made, materialOf } from './material.js';
  import type { Library } from './sheets';

  const { logos }: { logos: NonNullable<Library['logos']> } = $props(), { all, shown, across, cell: [w, h], edges: drawnEdges, themes: names, stuff } = logos;
  const calm: [string, string, string][] = [
    ['Material edge', 'One thin, clean edge. The theme picks its colour and what it is made of, and nothing is drawn on it.', 'On a very wide logo the edge is thin, so wood and leather are hard to tell apart.'],
    ['Fine line', 'Just a hairline inside the plate, in the theme’s colour.', 'So quiet that you have to know it to see it.'],
    ['Plate in the material', 'No edge at all. The plate behind the letters leans towards the material.', 'The plate gets a little lighter, which costs thin letters some contrast.'],
    ['Faint pattern', 'The theme’s drawing, barely lighter than the plate.', 'A logo that fills its plate hides nearly all of it.'],
    ['Soft glow', 'A little light in the theme’s colour behind the letters.', 'It hardly shows on a pale plate.'],
  ];
  const takes: [string, string, string][] = [
    ['Its own border', 'All of them are at the top of this page.', 'It is thin on a very wide logo, and it is only as good as the theme.'],
    ['A scene behind it', 'What the theme already puts behind a figure, such as a night sky or a grid. It goes dark round the letters.', 'You see little of it, because a logo fills most of its plate. Thin letters lose some of their contrast.'],
    ['On its shape', 'A coffin, a shield, a heart, with the logo across it.', 'The logo gets smaller when it is tall, and a few shapes say little, such as the circle and the diamond.'],
    ['On its thing', 'One big drawing behind it. The theme has two, and the one the logo hides the least is used.', 'A tall logo covers most of it. Flat drawings such as the planet and the bone are hard to recognise.'],
    ['Small things', 'Two drawings at the corners, never on a letter. The second comes from its second theme, if it has one.', 'If there is no room at a corner, one is left out. Themes share a few, such as the star.'],
    ['Standing up', 'The plate gets a thick side in the title’s colour.', 'It says nothing about the theme, and hardly shows where the colours are dark.'],
    ['A band with its year', 'The year it came out on a ribbon under it.', 'It says nothing about the theme either, and on a slanted logo it hangs a little loose.'],
    ['As old as it is', 'Folds, rubbed spots and yellow paper, more of them the older it is.', 'Only for what came out before 2000, so most of your titles stay new. On small letters the folds get in the way.'],
  ];
  // Numbered as they stand: a theme has one number and three letters, and the rest have a number each.
  const at = (name: string) => drawnEdges.findIndex((one) => one.name === name), eras: Record<string, string> = { ancient: 'Antiquity', medieval: 'The Middle Ages', century19: 'The 19th century', deco: 'The 1920s and 30s', fifties: 'The 1950s', seventies: 'The 1970s', eighties: 'The 1980s', nineties: 'The 1990s' }, genres: Record<string, string> = { claws: 'Horror', tape: 'Crime', keyholes: 'Mystery', shards: 'Thrillers', balloons: 'Family', signal: 'Science fiction', sparkle: 'Fantasy', confetti: 'Comedy', speed: 'Action', pad: 'Games', film: 'Drama' };
  const themed = Object.entries(edges as Record<string, string[]>).map(([key, three], i) => ({ name: names[key]!, n: i + 1, three: three.map((one, j) => ({ mark: `${i + 1}${'ABC'[j]}`, one })) })), rest = drawnEdges.slice(themed.length * 3).map(({ name }, i) => ({ mark: String(themed.length + 1 + i), one: name, goes: eras[Object.entries(byEra).find(([, one]) => one === name)?.[0] ?? ''] ?? genres[name]! }));
  const better = all.filter((one) => one.was && one.theme), told = better.filter((one) => one.told);
  const feels = [{ value: 'own', label: 'By its genres' }, ...moods.map((value: string) => ({ value, label: value[0]!.toUpperCase() + value.slice(1) }))];
  const edgeKinds = [{ value: 'none', label: 'None' }, { value: 'hair', label: 'Fine line' }, { value: 'material', label: 'Material' }, { value: 'theme', label: 'Drawn' }], backs = [{ value: 'plate', label: 'Plain' }, { value: 'grain', label: 'Material' }, { value: 'print', label: 'Pattern' }, { value: 'glow', label: 'Glow' }, { value: 'scene', label: 'Scene' }, { value: 'shape', label: 'Shape' }, { value: 'thing', label: 'Thing' }];
  let border = $state('material'), feel = $state('own'), back = $state('plate'), small = $state(false), tall = $state(false), band = $state(false), old = $state(false), every = $state(false);
  const take = $derived({ border, feel, back, small, tall, band, old }), list = $derived(every ? all : all.slice(0, shown));
  const borderOf = (one: (typeof all)[number], { border, feel }: { border: string; feel: string }) => (border === 'theme' && feel !== 'own' && one.theme ? (edges as Record<string, string[]>)[one.theme]![moods.indexOf(feel)]! : border);
  let sheet: Promise<HTMLImageElement> | undefined;
  const whole = () => (sheet ??= new Promise((done, failed) => { const i = new Image(); i.onload = () => done(i); i.onerror = failed; i.src = 'logos.webp'; }));
  // One at a time, so the page keeps moving. Whoever changes the mix in between starts the line anew.
  const line: (() => void)[] = []; let going = false;
  const work = () => { const next = line.shift(); if (!next) { going = false; return; } next(); setTimeout(work); };
  const drawn = (canvas: HTMLCanvasElement, given: { i: number; take: typeof take }) => {
    let now = given, due = false;
    const draw = async () => { const from = await whole(), one = all[now.i]!, [a, b] = one.size, c = Object.assign(document.createElement('canvas'), { width: a, height: b }); c.getContext('2d')!.drawImage(from, (now.i % across) * w, Math.floor(now.i / across) * h, a, b, 0, 0, a, b); const g = canvas.getContext('2d')!, made = logo(c, one, { ...now.take, border: borderOf(one, now.take) }); g.clearRect(0, 0, 400, 400); g.imageSmoothingQuality = 'high'; g.drawImage(made, 0, 0, 400, 400); };
    const ask = () => { if (due) return; due = true; line.push(() => { due = false; if (canvas.isConnected) void draw(); }); if (!going) { going = true; setTimeout(work); } };
    ask(); return { update(next: typeof given) { now = next; ask(); } };
  };
</script>

{#snippet edge(mark: string, one: string)}
  <div class="edge"><div class="pic" role="img" aria-label={`${called[one as keyof typeof called]}, on ${drawnEdges[at(one)]!.on}`} style:background-image="url(edges.webp)" style:background-position={`${at(one) % 10 * 100 / 9}% ${Math.floor(at(one) / 10) * 100 / Math.floor((drawnEdges.length - 1) / 10)}%`}></div><Text as="p" role="small">{mark} {called[one as keyof typeof called]}</Text></div>
{/snippet}

<Page>
  <Section title="Mix them yourself" mark={String(list.length)} list="whole">
    {#snippet end()}<Text quiet>Drawn here, on your own device, by rules alone. Nothing is picked by hand.</Text>{/snippet}
    <Stack gap="gap">
      <div class="choose">
        <Segmented label="Border" options={edgeKinds} bind:value={border} />
        {#if border === 'theme'}<Segmented label="Which of its three" options={feels} bind:value={feel} />{/if}
        <Segmented label="Behind it" options={backs} bind:value={back} />
        <Button label="Small things" pressed={small} onclick={() => (small = !small)} /><Button label="Standing up" pressed={tall} onclick={() => (tall = !tall)} /><Button label="Year" pressed={band} onclick={() => (band = !band)} /><Button label="Age" pressed={old} onclick={() => (old = !old)} />
      </div>
      <div class="grid">{#each list as one, i (one.name + i)}<canvas width="400" height="400" aria-label={one.name} use:drawn={{ i, take }}></canvas>{/each}</div>
      <div class="choose"><Button label={every ? 'Only these twelve' : `Try it on all ${all.length}`} onclick={() => (every = !every)} /></div>
    </Stack>
  </Section>
  {#each calm as [name, says, breaks], n (name)}
    <Section title={name} mark={'ABCDE'[n]} list="whole">
      {#snippet end()}<Text quiet>{says}</Text>{/snippet}
      <Stack gap="nest">
        <div class="grid">{#each { length: shown } as _, i (i)}<div class="take calm" role="img" aria-label={all[i]!.name} style:background-image="url(calm.webp)" style:background-position={`${i * 100 / (shown - 1)}% ${n * 100 / 4}%`}></div>{/each}</div>
        <Text as="p" role="read" long>Where it breaks: {breaks[0]!.toLowerCase() + breaks.slice(1)}</Text>
      </Stack>
    </Section>
  {/each}
  <Section title="Every material" mark={String(stuff.length)} list="whole">
    {#snippet end()}<Text quiet>What A to C are made of. Without a theme it is satin in the title’s own colour.</Text>{/snippet}
    <div class="grid">{#each stuff as { theme, on }, i (i)}<div><div class="pic" role="img" aria-label={on} style:background-image="url(stuff.webp)" style:background-size="600% auto" style:background-position={`${i % 6 * 20}% ${Math.floor(i / 6) * 100 / Math.floor((stuff.length - 1) / 6)}%`}></div><Text as="p" role="small">{theme ? names[theme] : 'No theme'}</Text><Text role="small" quiet>{made[materialOf(theme, '#000000')[0] as keyof typeof made]}</Text></div>{/each}</div>
  </Section>
  <Section title="Every border" mark={String(drawnEdges.length)} list="whole">
    {#snippet end()}<Text quiet>A is bold, B is playful, C is serious. The title’s genres decide which one it gets.</Text>{/snippet}
    <div class="themes">{#each themed as { name, n, three } (name)}<Stack gap="nest"><Text as="h3">{n} {name}</Text><div class="three">{#each three as { mark, one } (one)}{@render edge(mark, one)}{/each}</div></Stack>{/each}</div>
  </Section>
  <Section title="Without a theme" mark={String(rest.length)} list="whole">
    {#snippet end()}<Text quiet>When it is set decides, and if nobody knows, its genre.</Text>{/snippet}
    <div class="grid">{#each rest as { mark, one, goes } (one)}<div>{@render edge(mark, one)}<Text role="small" quiet>{goes}</Text></div>{/each}</div>
  </Section>
  <Section title="Better themes" mark={String(better.length)} list="whole">
    {#snippet end()}<Text quiet>A title used to get its rarest theme. Now it gets the one most of it is about.</Text>{/snippet}
    <Stack gap="nest">{#each told as one (one.name)}<Text as="p" role="read">{one.name}: {names[one.theme!]}, was {names[one.was!]}</Text>{/each}</Stack>
  </Section>
  {#each takes as [name, says, breaks], n (name)}
    <Section title={name} mark={String(n + 1)} list="whole">
      {#snippet end()}<Text quiet>{says}</Text>{/snippet}
      <Stack gap="nest">
        <div class="grid">{#each { length: shown } as _, i (i)}<div class="take" role="img" aria-label={all[i]!.name} style:background-image="url(takes.webp)" style:background-position={`${i * 100 / (shown - 1)}% ${(n + 1) * 100 / 8}%`}></div>{/each}</div>
        <Text as="p" role="read" long>Where it breaks: {breaks[0]!.toLowerCase() + breaks.slice(1)}</Text>
      </Stack>
    </Section>
  {/each}
</Page>

<style>
  .choose { display: flex; flex-wrap: wrap; gap: var(--space-nest); }
  .grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0 var(--space-gap); }
  canvas, .take { display: block; width: 100%; aspect-ratio: 1; margin-block: -7%; }
  .themes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-gap); }
  .three { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--space-nest); }
  .pic { width: 100%; aspect-ratio: 1; margin-block: -12%; background-repeat: no-repeat; background-size: 1000% 1000%; }
  .take { background-repeat: no-repeat; background-size: 1200% 900%; }
  .take.calm { background-size: 1200% 500%; }
  @media (max-width: 760px) { .themes { grid-template-columns: minmax(0, 1fr); } .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 var(--space-nest); } }
</style>
