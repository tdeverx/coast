<!-- The two things that do not fit in a capsule: a party with its film and clock, and an award with its badge. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import Face from '../../system/Face.svelte'; import Badge from '../charts/kit/Badge.svelte'; import { people, tall, wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import type { Note } from './note.svelte'; import { useTalk } from './talk.svelte';
  let { note: n, glass, cap, onsize }: { note: Note; glass: boolean; cap: number; onsize: (w: number, h: number) => void } = $props(); const talk = useTalk();
  let award = $state(0); $effect(() => { if (n.badge) { if (award) onsize(Math.min(cap, award), 112); } else onsize(Math.min(cap, 360), 184); });
</script>
<button class="hit" type="button" aria-label={[n.text, n.line].filter(Boolean).join(', ')} onclick={e => talk.press(n, e)}></button>
{#if n.badge}{#if glass}<img class="seep" src={wide(n.art!)} alt="" />{/if}<div class="award" bind:offsetWidth={award}><Badge art={tall(n.badge.art)} shape={n.badge.shape} size="84px" turn /><span class="words"><strong>{n.text}</strong><span>{n.line}</span></span></div>
{:else}<div class="party" class:whole={glass}><img src={wide(n.art!)} alt="" />{#if n.seconds}<b class="nums">{clock(n.seconds)}</b>{/if}
    <div class="foot"><Face person={people[n.who![0]]} size={40} dot={false} /><span class="words"><strong>{n.text}</strong><span>{n.line}</span></span><Button actionSize="regular" contentSpec={{ text: n.act!.text }} onclick={() => n.run()} /></div></div>{/if}
<style>
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; } .award, .party { pointer-events: none; } .words { flex: 1; min-width: 0; display: grid; } .words strong { font: var(--title); } .words span { font: var(--detail); color: var(--quiet-ink); } .words > * { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .award { position: absolute; left: 0; top: 0; width: max-content; box-sizing: border-box; height: 112px; display: flex; align-items: center; gap: 16px; padding: 14px 32px 14px 16px; } .award strong { font: var(--page-title); } .seep { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: .55; mask-image: linear-gradient(to right, rgb(0 0 0 / .2), #000); pointer-events: none; } .seep ~ .award { text-shadow: 0 1px 8px rgb(0 0 0 / .6); }
  .party { position: absolute; inset: 8px; border-radius: 26px; overflow: clip; } .party.whole { inset: 0; border-radius: inherit; } .party > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; mask-image: linear-gradient(to top, rgb(0 0 0 / .12), rgb(0 0 0 / .5) 36%, #000 68%); }
  b { position: absolute; left: 12px; top: 12px; font: var(--title); padding: 4px 10px; border-radius: 99px; background: rgb(0 0 0 / .55); } .foot { position: absolute; inset: auto 0 0; display: flex; align-items: center; gap: 10px; padding: 10px; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } .whole .foot { padding: 14px; } .whole b { left: 14px; top: 14px; } .foot :global(button) { pointer-events: auto; }
</style>
