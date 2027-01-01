<!--
  A mix of someone's own, like a channel with only what they have seen and love: put together by hand, shuffled by show, each show in its own order.
  It is a card on For You, a page in the sidebar, and the same player as everything else. The switch at the top tries the one open choice: with the controls of a show, or as if it were on television.
-->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import { Button, Card, Chat, Dock, Edge, Frame, FullPlayer, Icon, Pill, Player, Section, Segmented, Side, Stack, Swap, Text, grey, screen, type Held, type Playing, type SidePage } from '../../coastal';
  import { opens } from '../card/opens';
  import Bar from '../core/Bar.svelte';
  import { provideCore } from '../core/core.svelte';
  import Place from '../core/Place.svelte';
  import { providePlays } from '../core/plays.svelte';
  import { people } from '../hub/people';
  import Adding from './Adding.svelte';
  import { clock, Mix } from './mix.svelte';
  import Setup from './Setup.svelte';

  const core = provideCore(), plays = providePlays(), { playback } = plays, mix = new Mix();
  grey.on = core.greys;
  opens.title = core.open; opens.place = core.place; opens.mix = mix;
  if (location.search.includes('show')) mix.way = 'show';
  let wide = $state(0), over = $state(false), adds = $state(false);
  const alone = $derived(screen.phone && core.searching), covered = $derived(screen.narrow && core.hub), live = $derived(mix.way === 'live');
  $effect(() => { mix.hear(playback); });
  // What comes next can change while something plays.
  $effect(() => { const { list } = mix; untrack(() => { if (playback.playing && playback.last.id === list[0]!.id && playback.among?.list !== list) { const { whole } = playback; playback.start(playback.last, { title: 'Up next', list }); if (whole) playback.full(); } }); });
  const open = () => { adds = false; core.hub = true; }, play = () => { core.hub = false; mix.play(playback); };
  const mine = $derived(mix.list.some(({ id }) => id === playback.last.id));
  const left = $derived(Math.max(1, Math.round((mix.on.length - mix.at) / 60)));
  /** What plays, as the way it goes has it. */
  const playing = $derived.by((): Playing => {
    const { last } = playback, { on, next, now } = mix;
    if (!live || !mine) return last;
    return { ...last, title: on.part === undefined ? on.name : `${on.name}, ${on.which.split('  ')[1]}`, line: next ? `Your mix, next ${next.name}` : 'Your mix', live: { from: clock(-last.at, now), to: clock(last.length - last.at, now) } };
  });
  const held = $derived.by((): Held | undefined => {
    if (!playback.whole) return;
    return { hands: plays.hands, playing, volume: screen.phone ? undefined : plays.volume, muted: playback.muted, onplay: playback.flip, onstop: playback.stop, onseek: playback.seek, onskip: live ? undefined : playback.skip, onvolume: (to) => { plays.volume = to; playback.muted = false; }, onmute: () => { playback.muted = !playback.muted; },
      pages: [{ id: 'next', icon: 'antenna', label: 'Up next', content: among }, ...(live ? [] : [{ id: 'skip', icon: 'skip' as const, label: 'On to the next one', onclick: playback.skip }])] };
  });
  /** Its line in Upcoming, only when it is like television. */
  const own = $derived.by(() => { const midnight = new Date(mix.now).setHours(0, 0, 0, 0), now = (mix.now - midnight) / 60000; return { name: 'Your mix', all: mix.times.map(({ one, from }) => ({ id: one.id, name: one.name, line: one.which, art: one.art, at: Math.round(now + from / 60), minutes: one.minutes })) }; });
  const page = $derived<SidePage | undefined>(adds ? { id: 'add', title: 'Add what you have seen', content: adding } : undefined);
  const title = $derived(mix.kept.find(({ id }) => id === mix.on.of));
  onMount(async () => { await tick(); if (core.at.page === 'for-you') setTimeout(() => document.querySelector('[aria-label="What is in it"]')?.closest('section')?.scrollIntoView({ block: 'center' }), 600); });
</script>

<svelte:window onhashchange={core.hear} onkeydown={(event) => { if (event.key !== 'Escape' || event.defaultPrevented || !core.hub) return; event.preventDefault(); if (adds) adds = false; else core.hub = false; }} />

{#snippet says()}<Icon name="antenna" /><Text role="title">Your mix</Text>{/snippet}
{#snippet then()}<Text quiet>Then {mix.list.slice(1, 4).map(({ name }) => name).join(', ')}</Text>{/snippet}
{#snippet does()}<Button bare material="none" icon="list" label="What is in it" onclick={open} /><Button bare material="none" icon="shuffle" label="Shuffle what comes next" onclick={mix.shuffle} />{/snippet}
{#snippet first()}<Section title="Your mix" {says} end={then} list="whole">
  <Card size="large" shape="wide" across name={mix.on.name} logo={title?.logo} art={mix.on.art} line={`${mix.on.which}, ${live ? `on until ${clock(mix.on.length - mix.at, mix.now)}` : `${left} min left`}`} leads={{ icon: 'play', label: live ? 'Tune in' : 'Resume', onclick: play }} {does} onclick={play} />
</Section>{/snippet}
{#snippet content()}<Swap id={`${core.at.page} ${core.at.id ?? ''}`} what={core.at}>{#snippet children(at)}<Place {at} second={first} own={live ? own : undefined} onown={(id) => { if (id === mix.on.id) play(); else open(); }} />{/snippet}</Swap>{/snippet}
{#snippet bar()}<Dock at="top" shown={!covered && !over && !playback.whole} whole={alone} leave={wide}>{#snippet beside(room)}<Bar {room} />{/snippet}</Dock>{/snippet}
{#snippet among()}<Section title="Up next">{#each mix.times.slice(1, 9) as { one, from } (one.id)}<Card shape="wide" caption name={one.name} art={one.art} line={live ? clock(from, mix.now) : one.which} onclick={live ? undefined : () => playback.pick(one.id)} />{/each}</Section>{/snippet}
{#snippet stage()}<FullPlayer {playing} open={playback.whole} covered={core.hub} hands={plays.hands} bind:volume={plays.volume} bind:muted={playback.muted} bind:controls={plays.controls} bind:stands={plays.stands} onclose={playback.leave} ongone={() => { playback.there = false; }} onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} />{/snippet}
{#snippet pill()}<Player playing={playback.playing && playing} shown={!core.hub && !alone} aside={core.hub} bind:width={wide} bind:over onplay={playback.flip} onstop={playback.stop} onseek={playback.seek} onfull={playback.full}>
  <Pill you={{ name: people[0]!.name, art: people[0]!.face }} label="Your mix" pressed={core.hub} onclick={() => { adds = false; core.hub = !core.hub; }} shown={!alone && (!playback.whole || plays.controls || core.hub)} />
</Player>{/snippet}
{#snippet blur()}<Edge at="right" shade shown={core.hub} />{/snippet}
{#snippet adding()}<Adding {mix} />{/snippet}
{#snippet hub()}<Side label="Your mix" open={core.hub} onclose={() => (core.hub = false)} deeper={page} back={adds ? () => (adds = false) : undefined}><Setup {mix} onadd={() => (adds = true)} onplay={play} /></Side>{/snippet}
{#snippet player()}<Chat at="left" lines={[]} player={held} alone aside={core.hub} shown={playback.whole && plays.controls} onsend={() => {}} onreact={() => {}} ongone={() => {}} />{/snippet}
{#snippet toast()}<Dock at="top" shown={!core.searching && !covered && (!playback.whole || plays.controls)}><Stack center><Segmented label="How it plays" options={[{ value: 'show', label: 'Like a show' }, { value: 'live', label: 'Like live TV' }]} bind:value={() => mix.way, (to) => { mix.way = to as typeof mix.way; }} /></Stack></Dock>{/snippet}

<Frame {content} stage={playback.there ? stage : undefined} {bar} {blur} {hub} {pill} {player} {toast} />
