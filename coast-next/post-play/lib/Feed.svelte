<!-- A feed that fills the screen, one thing at a time, and settles on each. A title Coast picked, your stars, a question about your taste, or what a friend said. -->
<script module lang="ts">
  import type { Friend, Pick } from './data';
  export type FeedCard = { kind: 'title'; title: Pick; next?: boolean } | { kind: 'rate' } | { kind: 'doors' } | { kind: 'numbers' } | { kind: 'ask'; question: string; about: string; art: string; answers?: string[]; before?: string; after?: string } | { kind: 'friend'; friend: Friend };
</script>
<script lang="ts">
  import { Avatar, Button, Icon, Rating, Stack, Surface, Text, Title } from '../../../coastal';
  import Doors from './Doors.svelte';
  import Numbers from './Numbers.svelte';
  import Back from './Back.svelte';
  import type { Now } from './now.svelte';
  let { now, cards, bar = false }: { now: Now; cards: FeedCard[]; /** Your stars float at the foot of every card, with the way on beside them. */ bar?: boolean } = $props();
  const it = $derived(now.it);
  let at = $state(0), view = $state<HTMLElement>(), kept = $state<Record<string, string>>({});
  const go = (by: number) => view?.scrollTo({ top: (at + by) * view.clientHeight, behavior: 'smooth' });
  const keep = (id: string, what: string) => { kept[id] = kept[id] === what ? '' : what; };
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (the arrow keys go through it, as a wheel or a finger does) -->
<div class="feed" class:barred={bar} role="group" aria-label="Picked for you" tabindex="0" bind:this={view} onscroll={() => { at = Math.round(view!.scrollTop / view!.clientHeight); }} onkeydown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); go(1); } else if (event.key === 'ArrowUp') { event.preventDefault(); go(-1); } }}>
  {#each cards as card, i (i)}
    <section>
      {#if card.kind === 'doors'}
        <Doors {now} />
      {:else if card.kind === 'numbers'}
        <Back art={it.still} soft dark foot={false} />
        <div class="sheet"><Numbers {now} /></div>
      {:else if card.kind === 'title'}
        {@const one = card.title}
        <Back art={card.next ? it.next.art : one.large!} />
        <div class="words"><Stack gap="gap">
          <Stack across gap="nest"><Button size="small" material="clear" icon={card.next ? 'play' : 'sparkle'} label={card.next ? it.next.why : `${one.match}% match`} />{#if !card.next}<Text quiet>{one.why}</Text>{/if}</Stack>
          <div class="name"><Title as="h2" name={one.name} logo={one.logo} /></div>
          {#if card.next && it.kind === 'episode'}<Text role="title">{it.next.name}</Text>{/if}
          <Stack across gap="gap">{#each card.next ? it.next.facts : [one.kind === 'show' ? 'Show' : 'Movie', String(one.year), ...one.genres.slice(0, 2)] as fact (fact)}<Text quiet>{fact}</Text>{/each}</Stack>
          <div class="story"><Text role="read" lines={3}>{card.next ? it.next.story : one.story}</Text></div>
          <Stack across gap="gap"><Button material="clear" icon="play" label={card.next ? 'Play now' : 'Play'} onclick={now.again} />{#if card.next}<Text quiet counts>{now.starts}</Text>{:else}<Button material="none" icon="film" label="Trailer" onclick={() => {}} />{/if}</Stack>
        </Stack></div>
        {#if !card.next}<div class="rail"><Button bare icon="bookmark" label="Later" pressed={kept[one.id] === 'later'} onclick={() => keep(one.id, 'later')} /><Button bare icon="thumbsUp" label="More like this" pressed={kept[one.id] === 'more'} onclick={() => keep(one.id, 'more')} /><Button bare icon="thumbsDown" label="Not for me" pressed={kept[one.id] === 'less'} onclick={() => keep(one.id, 'less')} /><Button bare icon="share" label="Send to a friend" onclick={() => {}} /></div>{/if}
      {:else if card.kind === 'rate'}
        <Back art={it.still} soft dark foot={false} />
        <div class="middle"><Stack center gap="section"><Stack center gap="nest"><Text quiet>{it.kind === 'episode' ? `${it.title.name}, ${it.line}` : 'Movie'}</Text><Text as="h2" role="hero">How was {it.name}?</Text></Stack><div class="stars"><Rating label="Your rating" bind:value={now.stars} /></div><Text quiet>{now.stars ? 'Kept. What comes under this follows it' : 'Or just scroll on'}</Text></Stack></div>
      {:else if card.kind === 'ask'}
        <Back art={card.art} soft dark foot={false} />
        <div class="middle"><Stack center gap="section"><Stack center gap="nest"><Text quiet>{card.about}</Text><Text as="h2" role="hero">{card.question}</Text></Stack><Stack across center gap="gap">{#each card.answers ?? ['Yes', 'Sometimes', 'No'] as answer (answer)}<Button size="large" label={answer} pressed={kept[card.question] === answer} onclick={() => keep(card.question, answer)} />{/each}</Stack><Text quiet>{kept[card.question] ? (card.after ?? 'Kept in what you love and hate') : (card.before ?? 'One answer, and the feed under this changes')}</Text></Stack></div>
      {:else}
        <Back art={it.still} dark />
        <div class="words"><Stack gap="gap"><Stack across gap="nest"><Avatar name={card.friend.name} art={card.friend.art} /><Stack gap="tight"><Text>{card.friend.name} gave it {card.friend.stars} stars</Text><Text role="small" quiet>{card.friend.ahead ?? 'Watched it last week'}</Text></Stack></Stack><div class="story"><Text as="p" role="hero">“{card.friend.said}”</Text></div><Stack across gap="gap"><Button material="clear" icon="chat" label="Answer" onclick={() => {}} /><Button material="none" icon="party" label="Watch the next one together" onclick={() => {}} /></Stack></Stack></div>
      {/if}
    </section>
  {/each}
</div>
<div class="dots" aria-hidden="true">{#each cards as _, i (i)}<i class:on={i === at}></i>{/each}</div>
{#if bar}<div class="bar"><Surface material="glass" shape="round" fit><Text quiet>{now.stars ? `${it.name}, kept` : `How was ${it.name}?`}</Text><Rating label="Your rating" bind:value={now.stars} />{#if at < cards.length - 1}<Button bare size="small" material="none" icon="down" label={at ? 'The next one' : 'More for you'} onclick={() => go(1)} />{/if}</Surface></div>
{:else if at < cards.length - 1}<div class="more"><Button bare material="none" icon="down" label="The next one" onclick={() => go(1)} /></div>{/if}

<style>
  .feed { position: absolute; inset: 0; overflow: hidden auto; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; outline: none; }
  section { position: relative; height: 100%; overflow: hidden; scroll-snap-align: start; scroll-snap-stop: always; }
  .words { position: absolute; inset: auto var(--space-edge) calc(var(--space-edge) + var(--size-control)); max-width: var(--width-wide); }
  .name { max-width: var(--width-name); }
  .story { max-width: var(--width-read); }
  .sheet { position: absolute; inset: var(--top) var(--space-edge) calc(var(--space-edge) + var(--size-control) + var(--space-section)); }
  .middle { position: absolute; inset: 0; display: grid; place-content: center; }
  .stars { zoom: 3.2; }
  .rail { position: absolute; inset: auto var(--space-edge) calc(var(--space-edge) + var(--size-control)) auto; display: grid; gap: var(--space-gap); }
  .dots { position: absolute; inset: 0 auto 0 var(--space-nest); display: grid; align-content: center; gap: var(--space-nest); pointer-events: none; }
  .dots i { width: var(--space-tight); height: var(--space-tight); border-radius: var(--radius-round); background: var(--ink); opacity: var(--opacity-off); }
  .dots .on { height: var(--space-gap); opacity: 1; }
  .barred .words, .barred .rail { bottom: calc(var(--space-edge) + var(--size-control) + var(--space-section)); }
  .bar { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-content: center; }
  .more { position: absolute; inset: auto 0 var(--space-nest); display: grid; justify-content: center; }
</style>
