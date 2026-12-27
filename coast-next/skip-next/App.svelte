<!-- A film that plays, and one way at a time to skip its intro or to go on to the next episode. -->
<script lang="ts">
  import { Caption, Chat, Edge, Frame, Hands, lasts, screen, type NoteContent } from '../../coastal';
  import { Demo } from './demo.svelte';
  import { inPill, moves } from './ideas';
  import Picks from './Picks.svelte';
  import Nexts from './Nexts.svelte';
  import Screen from './Screen.svelte';
  import Skips from './Skips.svelte';

  const demo = new Demo(), hands = new Hands();
  // Without the numbers, to take a picture.
  const clean = new URLSearchParams(location.search).has('clean');
  let volume = $state(70), muted = $state(false), high = $state(0), stands = $state(0), saying = $state<NoteContent>();
  // The controls leave after a while, as they do over a film.
  let awake = $state(true), timer: ReturnType<typeof setTimeout> | undefined;
  function wake() { awake = true; clearTimeout(timer); timer = setTimeout(() => { awake = false; }, lasts.glance * 1000); }
  wake();
  const stays = $derived(demo.paused || !!hands.page || hands.keys || hands.moving !== undefined || hands.pointing !== undefined || hands.holds);
  const there = $derived((awake || stays) && !(inPill(demo.kind, demo.idea) || (moves(demo.kind, demo.idea) && demo.offers)));
  $effect(() => { hands.there = there; hands.wake = wake; });
  // Where the two would meet it stands over the controls. The line is only there with all of them.
  const rise = $derived(there && (screen.narrow || !!hands.line) ? hands.high - (screen.phone ? 0 : 8) : 0);
  // The chat has to stand before it hears of an intro, or its button never comes out.
  let stood = $state(false);
  $effect(() => { const timer = setTimeout(() => { stood = true; }, 500); return () => clearTimeout(timer); });
  /** What the scrub line shows. The way past an intro that the chat has itself is only for today's. */
  const playing = $derived({ ...demo.item, at: demo.at, paused: demo.paused, segments: stood && demo.kind === 'skip' && demo.idea === 0 ? [{ type: 'Intro', start: 42, end: 72 }] : [] });
  const player = $derived({ hands, playing, volume: screen.phone ? undefined : volume, muted, onplay: demo.flip, onstop: () => demo.start(), onseek: (to: number) => { if (demo.offers && demo.kind === 'skip' && to >= demo.end) demo.take(); else demo.seek(to); }, onvolume: (to: number) => { volume = to; }, onmute: () => { muted = !muted; } });
  const notes = $derived<NoteContent[]>(demo.kind === 'next' && demo.idea === 0 && demo.offers ? [{ id: 'next', title: 'Next episode', line: demo.next.line, art: demo.next.art, left: demo.left, actions: [{ text: 'Play now', icon: 'play', tone: 'success', run: demo.take }, { text: 'Stay', icon: 'close', run: demo.leave }] }] : []);
  /** Words without a body stand on a soft edge. */
  const foot = $derived(demo.offers && (demo.kind === 'skip' ? demo.idea === 3 : [2, 3, 4, 6].includes(demo.idea)));
</script>

<svelte:window onpointermove={({ pointerType }) => { if (pointerType !== 'touch') wake(); }} onpointerdown={wake} onhashchange={demo.read} />

{#snippet stage()}<Screen {demo} onpress={() => { if (moves(demo.kind, demo.idea) && demo.offers) demo.leave(); }} />{/snippet}
{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!saying || foot} stands={saying ? stands + (there ? hands.high : 0) : high + rise} />
  <Edge at="right" shown={false} rail={demo.offers && demo.kind === 'skip' && demo.idea === 6} />
{/snippet}
{#snippet player_()}
  {#if demo.kind === 'skip'}<Skips {demo} {rise} />{:else}<Nexts {demo} {rise} bind:high />{/if}
  <Caption {notes} above={there ? hands.high : false} waits={hands.shows} onleave={demo.leave} bind:saying bind:stands />
  <Chat lines={[]} {player} alone at="middle" shown={there} onsend={() => {}} onreact={() => {}} ongone={() => {}} />
{/snippet}
{#snippet pill()}{#if !clean}<Picks {demo} />{/if}{/snippet}

<Frame {stage} {blur} {pill} player={player_} />
