<!-- Something that plays, and four ways for what opens in its controls, beside how it is now. -->
<script lang="ts">
  import { Button, Card, Cell, Chat, Dock, Edge, Frame, FullPlayer, Hands, screen, Section, Segmented, type Held } from '../../coastal';
  import Beside from './Beside.svelte';
  import { Demo, languages, sizes, tracks, type Page, type What, type Who } from './demo.svelte';
  import Inside from './Inside.svelte';
  import Looks from './Looks.svelte';
  import Now from './Now.svelte';
  import Panel from './Panel.svelte';
  import Said from './Said.svelte';
  import Shelf from './Shelf.svelte';

  const demo = new Demo(), hands = new Hands(), asked = new URLSearchParams(location.search), clean = asked.has('clean');
  let way = $state(asked.get('way') ?? '5'), page = $state<Page>('queue'), side = $state(false), controls = $state(false), volume = $state(70), muted = $state(false), stands = $state(0);
  if (asked.has('what')) demo.start(asked.get('what') as What);
  if (asked.has('who')) demo.who = asked.get('who') as Who;
  const shut = () => { hands.page = undefined; side = false; };
  $effect(() => { void [way, demo.what]; shut(); });
  // What is set on the words has to be seen on them: where the page covers their place, they go to the top.
  $effect(() => { hands.talks = !demo.song && !!hands.page && (way === '1' || way === '2' || way === '6'); });

  type Pages = NonNullable<Held['pages']>;
  const kinds: { id: Page; icon: 'list' | 'subtitles' | 'volume' | 'hd'; label: string }[] = [{ id: 'queue', icon: 'list', label: 'Queue' }, { id: 'subtitles', icon: 'subtitles', label: 'Subtitles' }, { id: 'sound', icon: 'volume', label: 'Sound' }, { id: 'quality', icon: 'hd', label: 'Quality' }];
  const mine = $derived(demo.song ? kinds.slice(0, 1) : kinds);
  const rowed = $derived({ id: 'queue', icon: 'list' as const, label: 'Queue', as: 'row' as const, content: rowQueue });
  const pages = $derived<Pages>(way === '1' ? mine.map((one) => ({ ...one, content: { queue: shelfQueue, subtitles: shelfSubtitles, sound: shelfSound, quality: shelfQuality }[one.id] }))
    : way === '2' ? [{ id: 'panel', icon: demo.song ? 'list' : 'sliders', label: demo.song ? 'Queue' : 'Queue, subtitles, sound and quality', content: panel, as: 'panel' }]
    : way === '6' ? [demo.song ? { id: 'panel', icon: 'list', label: 'Queue', content: bare, as: 'panel', choices: [] } : { id: 'panel', icon: 'sliders', label: 'Queue, subtitles, sound and quality', content: bare, as: 'panel', choices: kinds.map(({ id, icon, label }) => ({ value: id, icon, label })), choice: page, onchoose: (to) => (page = to as Page) }]
    : way === '3' ? [{ id: 'side', icon: demo.song ? 'list' : 'sliders', label: demo.song ? 'Queue' : 'Queue, subtitles, sound and quality', pressed: side, onclick: () => (side = !side) }]
    : way === '5' ? (demo.song ? [rowed] : [rowed, { id: 'subtitles', icon: 'subtitles', label: 'Subtitles', pressed: side, onclick: () => (side = !side) }, { id: 'sound', icon: 'volume', label: 'Sound', menu: sound }, { id: 'quality', icon: 'hd', label: 'Quality', menu: quality }])
    : way === '4' ? mine.map((one) => ({ ...one, as: 'row' as const, content: { queue: rowQueue, subtitles: rowSubtitles, sound: rowSound, quality: rowQuality }[one.id] }))
    : demo.song ? [{ id: 'queue', icon: 'list', label: 'Queue', content: now }]
    : [...(screen.phone ? [{ id: 'all', icon: 'sliders' as const, label: 'Subtitles, sound and quality', menu: all }] : [{ id: 'subtitles', icon: 'subtitles' as const, label: 'Subtitles', menu: subtitles }, { id: 'sound', icon: 'volume' as const, label: 'Sound', menu: sound }, { id: 'quality', icon: 'hd' as const, label: 'Quality', menu: quality }]), ...(demo.what === 'show' && demo.may ? [{ id: 'list', icon: 'list' as const, label: 'Episodes', content: episodes }] : [])]);
  const player = $derived<Held>({ hands, playing: demo.playing, host: demo.host, volume: screen.phone ? undefined : volume, muted, pages, onplay: demo.flip, onstop: () => demo.start(demo.what), onseek: demo.seek, onvolume: (to) => { volume = to; muted = false; }, onmute: () => (muted = !muted), onskip: demo.skip, onback: demo.back });
  const ways = ['0', '1', '2', '3', '4', '5', '6'].map((value) => ({ value, label: value === '0' ? 'Now' : value }));
  const whats = [{ value: 'movie', label: 'Movie' }, { value: 'show', label: 'Show' }, { value: 'music', label: 'Music' }], whos = [{ value: 'alone', label: 'Alone' }, { value: 'host', label: 'You host' }, { value: 'guest', label: 'June hosts' }];
</script>

{#snippet bare()}<Panel {demo} bare bind:page />{/snippet}
{#snippet panel()}<Panel {demo} bind:page />{/snippet}
{#snippet shelfQueue()}<Shelf {demo} page="queue" />{/snippet}{#snippet shelfSubtitles()}<Shelf {demo} page="subtitles" />{/snippet}{#snippet shelfSound()}<Shelf {demo} page="sound" />{/snippet}{#snippet shelfQuality()}<Shelf {demo} page="quality" />{/snippet}
{#snippet rowQueue()}<Inside {demo} page="queue" onback={shut} />{/snippet}{#snippet rowSubtitles()}<Inside {demo} page="subtitles" onback={shut} />{/snippet}{#snippet rowSound()}<Inside {demo} page="sound" onback={shut} />{/snippet}{#snippet rowQuality()}<Inside {demo} page="quality" onback={shut} />{/snippet}
{#snippet now()}<Now {demo} />{/snippet}
{#snippet episodes()}<Section title="Season 2" at={demo.on}>{#each demo.items as one (one.id)}<Card shape="wide" art={one.art} name={one.name} caption line={demo.state(one) === 'now' ? 'Playing' : one.line} onclick={() => demo.play(one.id)} />{/each}</Section>{/snippet}
{#snippet subtitles()}{#each languages as one (one)}<Cell label={one} pressed={one === demo.language} onclick={() => (demo.language = one)} />{/each}<Looks {demo} />{/snippet}
{#snippet sound()}{#each tracks as one (one)}<Cell label={one} pressed={one === demo.track} onclick={() => (demo.track = one)} />{/each}{/snippet}
{#snippet quality()}{#each sizes as one (one)}<Cell label={one} pressed={one === demo.sharp} onclick={() => (demo.sharp = one)} />{/each}{/snippet}
{#snippet all()}<Cell icon="subtitles" label="Subtitles" menu={subtitles} /><Cell icon="volume" label="Sound" menu={sound} /><Cell icon="hd" label="Quality" menu={quality} />{/snippet}

{#snippet stage()}<FullPlayer {hands} open fresh playing={demo.playing} host={demo.host} beside={side && !screen.narrow} words={demo.words} look={demo.look} quiet={side && screen.phone} bind:controls bind:stands bind:volume bind:muted onclose={shut} onplay={demo.flip} onstop={() => demo.start(demo.what)} onseek={demo.seek} onskip={demo.skip} onback={demo.back} />{/snippet}
{#snippet blur()}<Edge at="right" shade shown={side} />{/snippet}
{#snippet hub()}{#if way === '3'}<Beside {demo} open={side} bind:page onclose={() => (side = false)} />{:else if way === '5'}<Said {demo} open={side} onclose={() => (side = false)} />{/if}{/snippet}
{#snippet talk()}<Chat lines={[]} {player} alone={demo.who === 'alone'} at="left" shown={controls || !!hands.page || (side && !screen.phone)} onsend={() => {}} onreact={() => {}} ongone={() => {}} />{/snippet}
{#snippet picks()}{#each whats as { value, label } (value)}<Cell {label} pressed={value === demo.what} onclick={() => demo.start(value as What)} />{/each}<Cell heading label="Who is there" />{#each whos as { value, label } (value)}<Cell {label} pressed={value === demo.who} onclick={() => (demo.who = value as Who)} />{/each}{/snippet}
{#snippet pick()}<div class="pick" class:narrow={screen.narrow}><Segmented label="Which one" options={ways} bind:value={way} />{#if screen.narrow}<Button bare icon="more" label="What plays, and who is there" menu={picks} />{:else}<Segmented label="What plays" options={whats} bind:value={() => demo.what, (to) => demo.start(to as What)} /><Segmented label="Who is there" options={whos} bind:value={() => demo.who, (to) => (demo.who = to as Who)} />{/if}</div>{/snippet}
{#snippet top()}{#if !clean}<Dock at="top" shown={!side}>{#snippet end()}{@render pick()}{/snippet}</Dock>{/if}{/snippet}

<Frame {stage} {blur} {hub} pill={top} player={talk} />

<style>
  .pick { display: flex; gap: var(--space-nest); }
  /* by hand: clear of the way back, on the other side */
  .narrow { max-width: calc(100vw - 2 * var(--space-edge) - var(--size-control) - var(--space-nest)); }
  .narrow > :global(:first-child) { min-width: 0; }
</style>
