<!-- 19. A pile of posters to throw. Right keeps one for later, left says it is not for you, up plays it. What comes next lies on top. The buttons under it do the same. -->
<script module lang="ts">
  export const idea = { group: 'A feed', name: 'The pile', says: 'Throw a poster right to keep it for later, left if it is not for you, up to play. The next one lies on top.' };
</script>
<script lang="ts">
  import { Button, Rating, Stack, Text } from '../../../coastal';
  import { Back, Pic, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const pile = $derived([{ id: 'next', name: it.kind === 'episode' ? it.next.name : it.next.title.name, tall: it.next.title.tall, why: it.next.why, match: 100 }, ...shelf.slice(0, 14)]);
  let gone = $state(0), later = $state<string[]>([]), never = $state<string[]>([]), dx = $state(0), dy = $state(0), held = $state<{ x: number; y: number }>();
  const top = $derived(pile[gone]), way = $derived(dy < -90 && Math.abs(dx) < 120 ? 'up' : dx > 90 ? 'right' : dx < -90 ? 'left' : '');
  const says = { up: 'Play it', right: 'Later', left: 'Not for me', '': '' };
  const send = (to: string) => { if (!top) return; if (to === 'right') later = [top.tall, ...later]; else if (to === 'left') never = [top.tall, ...never]; else now.again(); gone += 1; dx = dy = 0; };
</script>

<Back art={top?.tall ?? it.still} soft dark foot={false} />
<div class="page">
  <div class="side"><Stack center gap="nest"><Text quiet>Not for me</Text><div class="kept">{#each never.slice(0, 3) as art, i (art)}<div style:rotate="{-6 + i * 5}deg"><Pic shape="poster" {art} /></div>{/each}</div><Text role="small" quiet counts>{never.length}</Text></Stack></div>
  <Stack center gap="gap">
    <div class="pile">
      {#each pile.slice(gone, gone + 3).toReversed() as one, k (one.id)}
        {@const depth = Math.min(2, pile.length - gone - 1) - k}{@const own = one.id === top?.id}
        <!-- svelte-ignore a11y_no_static_element_interactions (the three buttons under the pile do the same) -->
        <div class="card" style:transform={own ? `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)` : `translateY(${depth * 10}px) scale(${1 - depth * 0.05}) rotate(${depth * (k % 2 ? 2 : -2)}deg)`}
          onpointerdown={(event) => { if (!own) return; held = { x: event.clientX, y: event.clientY }; (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId); }}
          onpointermove={(event) => { if (held && own) { dx = event.clientX - held.x; dy = event.clientY - held.y; } }}
          onpointerup={() => { if (!held) return; held = undefined; if (way) send(way); else dx = dy = 0; }}>
          <Pic shape="poster" art={one.tall} />{#if own && way}<div class="says"><Text role="title">{says[way]}</Text></div>{/if}
        </div>
      {/each}
    </div>
    {#if top}<Stack center gap="tight"><Text role="title">{top.name}</Text><Text quiet counts>{top.match === 100 ? `${top.why}. ${now.starts}` : `${top.match}% match. ${top.why}`}</Text></Stack>{:else}<Text role="title">That was all for tonight</Text>{/if}
    <Stack across center gap="gap"><Button bare icon="thumbsDown" label="Not for me" onclick={() => send('left')} /><Button size="large" icon="play" label="Play it" onclick={() => send('up')} /><Button bare icon="bookmark" label="Later" onclick={() => send('right')} /></Stack>
  </Stack>
  <div class="side"><Stack center gap="nest"><Text quiet>Later</Text><div class="kept">{#each later.slice(0, 3) as art, i (art)}<div style:rotate="{6 - i * 5}deg"><Pic shape="poster" {art} /></div>{/each}</div><Text role="small" quiet counts>{later.length}</Text></Stack></div>
</div>
<div class="rate"><Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack></div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; justify-items: center; gap: var(--space-section); }
  .pile { position: relative; width: calc(var(--size-card) * 1.1); aspect-ratio: var(--shape-poster); }
  .card { position: absolute; inset: 0; touch-action: none; user-select: none; cursor: grab; }
  .says { position: absolute; inset: 0; display: grid; place-content: center; background: var(--fill-shade); border-radius: var(--radius); }
  .side { width: var(--width-half); }
  .kept { position: relative; width: calc(var(--size-card) * 0.4); aspect-ratio: var(--shape-poster); }
  .kept > div { position: absolute; inset: 0; }
  .rate { position: absolute; inset: auto auto var(--space-edge) var(--space-edge); }
</style>
