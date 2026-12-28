<script module lang="ts">
  import type { About } from '../examples';
  import { album, saltglass, verse } from '../made-up';
  export const about: About = { screen: true, base: { open: true, of: 'film', volume: 70 }, more: [{ title: 'record', all: { 'A song on its record': { of: 'song', record: album }, 'With its words': { of: 'song', record: album, lines: verse } } }, { title: 'next', all: { 'What comes next': { of: 'film', next: { id: saltglass.id, name: 'Saltglass', art: saltglass.wide, facts: ['Movie', '2026', '1 h 54'], story: 'A lamp keeper finds the sea has kept a copy of every light she ever lit.', note: 'Starts in 12 seconds' } } } }] };
</script>
<script lang="ts">
  import { Chat, Frame, FullPlayer, Hands, Icon, Pill, Player, type Held, type Playing } from '../../index';
  import Behind from '../parts/Behind.svelte';
  import { film, song } from '../made-up';
  import type { Shown } from '../examples';
  let { options, change }: Shown = $props();
  const { of, ...rest } = $derived(options);
  let own = $state<Partial<Playing>>({}), controls = $state(false);
  const now = $derived({ ...(of === 'song' ? song : film), ...own });
  // Its controls stand in the pill of a `Chat`, so the two share these.
  const hands = new Hands();
  const flip = () => (own = { ...own, paused: !now.paused }), seek = (at: number) => (own = { ...own, at }), stop = () => change('open', false);
  const player = $derived<Held | undefined>(options.open ? { hands, playing: now, host: options.host, volume: options.volume, muted: !!options.muted, onplay: flip, onstop: stop, onseek: seek,
    onvolume: (to) => { change('volume', to); change('muted', false); }, onmute: () => change('muted', !options.muted) } : undefined);
</script>

{#snippet content()}<Behind />{/snippet}
{#snippet stage()}<FullPlayer {...rest} {hands} open={!!options.open} playing={now} bind:controls bind:volume={() => options.volume, (volume) => change('volume', volume)} bind:muted={() => !!options.muted, (muted) => change('muted', muted)}
  onclose={stop} onplay={flip} onstop={stop} onseek={seek} onskip={() => (own = {})} onback={() => (own = {})} onnext={() => change('next', undefined)} onstay={() => change('next', undefined)} />{/snippet}
<!-- Where the picture comes from, and where it plays on while what comes next has the screen. -->
{#snippet pill()}<Player playing={options.open ? now : undefined} onplay={flip} onstop={stop} onseek={seek} onfull={() => change('next', undefined)}><Pill label="Your hub"><Icon name="user" /></Pill></Player>{/snippet}
{#snippet talk()}<Chat lines={[]} {player} alone at="middle" shown={!!player && controls} onsend={() => {}} onreact={() => {}} ongone={() => {}} />{/snippet}
<Frame {content} {stage} {pill} player={talk} />
