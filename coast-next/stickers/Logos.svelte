<!-- The logo sticker in eight numbered takes, and a place to mix them. The takes are pictures drawn beforehand; the mix is drawn here, by the same code. -->
<script lang="ts">
  import { Button, Page, Section, Segmented, Stack, Text } from '../../coastal';
  import { logo } from './logo.js';
  import type { Library } from './sheets';

  const { logos }: { logos: NonNullable<Library['logos']> } = $props(), { all, shown, across, cell: [w, h] } = logos;
  const takes: [string, string, string][] = [
    ['Its own border', 'Blood for vampires, hazard tape for nuclear war, rope for pirates, bricks for toys. There are 25, one for each theme.', 'It is thin on a very wide logo, and it is only as good as the theme: a title filed under the wrong one gets the wrong border.'],
    ['A scene behind it', 'What the theme already puts behind a figure, such as a night sky or a grid. It goes dark round the letters.', 'You see little of it, because a logo fills most of its plate. Thin letters lose some of their contrast.'],
    ['On its shape', 'A coffin, a shield, a heart, with the logo across it.', 'The logo gets smaller when it is tall, and a few shapes say little, such as the circle and the diamond.'],
    ['On its thing', 'One big drawing behind it. The theme has two, and the one the logo hides the least is used.', 'A tall logo covers most of it. Flat drawings such as the planet and the bone are hard to recognise.'],
    ['Small things', 'The theme’s two drawings at the corners, never on a letter.', 'If there is no room at a corner, one is left out. Themes share a few, such as the star.'],
    ['Standing up', 'The plate gets a thick side in the title’s colour.', 'It says nothing about the theme, and hardly shows where the colours are dark.'],
    ['A band with its year', 'The year it came out on a ribbon under it.', 'It says nothing about the theme either, and on a slanted logo it hangs a little loose.'],
    ['As old as it is', 'Folds, rubbed spots and yellow paper, more of them the older it is.', 'Only for what came out before 2000, so most of your titles stay new. On small letters the folds get in the way.'],
  ];
  const edges = [{ value: 'line', label: 'Plain line' }, { value: 'theme', label: 'Its own' }], backs = [{ value: 'plate', label: 'Plate' }, { value: 'scene', label: 'Scene' }, { value: 'shape', label: 'Shape' }, { value: 'thing', label: 'Thing' }];
  let border = $state('theme'), back = $state('plate'), small = $state(true), tall = $state(false), band = $state(false), old = $state(false), every = $state(false);
  const take = $derived({ border, back, small, tall, band, old }), list = $derived(every ? all : all.slice(0, shown));
  let sheet: Promise<HTMLImageElement> | undefined;
  const whole = () => (sheet ??= new Promise((done, failed) => { const i = new Image(); i.onload = () => done(i); i.onerror = failed; i.src = 'logos.webp'; }));
  // One at a time, so the page keeps moving. Whoever changes the mix in between starts the line anew.
  const line: (() => void)[] = []; let going = false;
  const work = () => { const next = line.shift(); if (!next) { going = false; return; } next(); setTimeout(work); };
  const drawn = (canvas: HTMLCanvasElement, given: { i: number; take: object }) => {
    let now = given, due = false;
    const draw = async () => { const from = await whole(), one = all[now.i]!, [a, b] = one.size, c = Object.assign(document.createElement('canvas'), { width: a, height: b }); c.getContext('2d')!.drawImage(from, (now.i % across) * w, Math.floor(now.i / across) * h, a, b, 0, 0, a, b); const g = canvas.getContext('2d')!, made = logo(c, one, now.take); g.clearRect(0, 0, 400, 400); g.imageSmoothingQuality = 'high'; g.drawImage(made, 0, 0, 400, 400); };
    const ask = () => { if (due) return; due = true; line.push(() => { due = false; if (canvas.isConnected) void draw(); }); if (!going) { going = true; setTimeout(work); } };
    ask(); return { update(next: typeof given) { now = next; ask(); } };
  };
</script>

<Page>
  <Section title="Mix them yourself" mark={String(list.length)} list="whole">
    {#snippet end()}<Text quiet>Drawn here, on your own device, by rules alone. Nothing is picked by hand.</Text>{/snippet}
    <Stack gap="gap">
      <div class="choose">
        <Segmented label="Border" options={edges} bind:value={border} />
        <Segmented label="Behind it" options={backs} bind:value={back} />
        <Button label="Small things" pressed={small} onclick={() => (small = !small)} /><Button label="Standing up" pressed={tall} onclick={() => (tall = !tall)} /><Button label="Year" pressed={band} onclick={() => (band = !band)} /><Button label="Age" pressed={old} onclick={() => (old = !old)} />
      </div>
      <div class="grid">{#each list as one, i (one.name + i)}<canvas width="400" height="400" aria-label={one.name} use:drawn={{ i, take }}></canvas>{/each}</div>
      <div class="choose"><Button label={every ? 'Only these twelve' : `Try it on all ${all.length}`} onclick={() => (every = !every)} /></div>
    </Stack>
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
  .take { background-repeat: no-repeat; background-size: 1200% 900%; }
  @media (max-width: 760px) { .grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 var(--space-nest); } }
</style>
