<!-- Closest to today: one narrow column in the middle, over a picture that comes into focus as you get closer. -->
<script lang="ts">
  import Backdrop from '../parts/Backdrop.svelte'; import Swap from '../parts/Swap.svelte'; import Mark from '../parts/Mark.svelte'; import Body from '../parts/Body.svelte'; import Steps from '../parts/Steps.svelte'; import People from '../parts/People.svelte'; import Pin from '../parts/Pin.svelte'; import { useMoves } from '../../../system/feel'; import { useArrival } from '../arrival.svelte';
  let { phone, gone }: { phone: boolean; gone: boolean } = $props(); const a = useArrival(), moves = useMoves();
</script>
<Backdrop blur={26 - a.depth * 22} {gone} />
{#if !a.landing}<div class="room scroller" out:moves.pop={{ from: 1.04 }}>
  <div class="column" class:open={a.step === 'who'}><Swap on={a.step === 'who' ? 'who' : 'steps'} how="focus">{#snippet children(on)}
    {#if on === 'who'}<div class="who"><Swap on={a.title} how="focus">{#snippet children(t)}<h1>{t}</h1>{/snippet}</Swap><People size={phone ? 84 : 124} /><div class="under">{#if a.person?.lock}<div in:moves.arrive={{ i: 2 }}><Pin /></div>{/if}</div></div>
    {:else}<form onsubmit={e => { e.preventDefault(); void a.next(); }}><Mark /><Swap on={a.step}>{#snippet children(step)}<div class="step"><header><h1>{a.title}</h1>{#if a.line}<p>{a.line}</p>{/if}</header><Body {step} /></div>{/snippet}</Swap>
      {#if a.error}<p class="wrong" role="alert" in:moves.pop>{a.error}</p>{/if}<Steps /></form>{/if}{/snippet}</Swap></div>
</div>{/if}
<style>
  .room { position: absolute; inset: 0; display: grid; justify-items: center; align-items: safe center; padding: 88px 16px 96px; overflow-x: clip; } .column { width: min(100%, 380px); min-width: 0; }
  form, .who { display: grid; gap: 24px; min-width: 0; } form > :global(*), .who > :global(*) { min-width: 0; } .who { gap: 40px; } .step { display: grid; gap: 24px; } header { display: grid; gap: 8px; text-align: center; justify-items: center; } h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; text-align: center; text-shadow: 0 2px 14px rgb(0 0 0 / .4); text-wrap: balance; } p { font: 500 14px/20px var(--font-sans); color: rgb(255 255 255 / .82); text-wrap: balance; } .wrong { color: #ff9aa2; text-align: center; font: var(--title); } .under { min-height: 112px; }
  @media (max-width: 767px) { .room { padding-inline: 20px; } }
</style>
