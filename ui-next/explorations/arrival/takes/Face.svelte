<!-- One face in the middle and everything happens to it: friends stand beside it, services clip on, what you've watched
     gathers round it, and it turns into the dial when there are more of you. One question at a time. -->
<script lang="ts">
  import Backdrop from '../parts/Backdrop.svelte'; import Swap from '../parts/Swap.svelte'; import Body from '../parts/Body.svelte'; import Steps from '../parts/Steps.svelte'; import Icon from '../../../components/internal/Icon.svelte'; import Button from '../../../components/Button.svelte'; import FaceDial from '../../../system/FaceDial.svelte'; import { reduced, useMoves } from '../../../system/feel'; import { allTitles, household, people, tall } from '../../shared/data'; import { large } from '../../demo/heroes'; import { nobody, useArrival, ways } from '../arrival.svelte';
  let { phone, gone }: { phone: boolean; gone: boolean } = $props(); const a = useArrival(), moves = useMoves(), size = $derived(phone ? 136 : 176), N = 24;
  const face = $derived(a.face); let at = $state(0); const n = household.length, off = (i: number) => { const d = (((i - at) % n) + n) % n; return d > n / 2 ? d - n : d; };
  const ring = $derived(a.step === 'history'), beside = $derived(a.way === 'invite' && a.verified && a.at < 2), out = $derived(size / 2 + (phone ? 28 : 34));
  function choose(id: string) { a.near = id; if (household.find(p => p.id === id)!.lock) a.enter(id); }
</script>
<Backdrop blur={a.step === 'who' ? 0 : 18 - a.depth * 12} shade="low" {gone} />
{#if a.step === 'who' && !a.landing}<div class="scenes" out:moves.pop={{ from: 1 }}>{#each household as p, i (p.id)}{@const d = off(i)}{#if Math.abs(d) < 1.2}<img src={large(p.art)} alt="" style:opacity={Math.max(0, 1 - Math.abs(d) * 1.2)} style:transform={`translateX(${reduced() ? 0 : d * 14}%) scale(1.06)`} />{/if}{/each}<i></i></div>{/if}
{#if !a.landing}<div class="room scroller" out:moves.pop={{ from: 1.04 }}>
  <Swap on={a.step === 'who' ? 'who' : 'steps'} how="focus">{#snippet children(on)}
  {#if on === 'who'}<div class="dial"><h2>Who’s watching?</h2><FaceDial people={household} value={a.near ?? 'morgan'} size={phone ? 150 : 200} bind:at onchange={choose} ondone={() => a.enter(a.near ?? 'morgan')}><Button actionSize="regular" contentSpec={{ text: 'Come in', icon: 'arrow' }} onclick={() => a.enter(a.near ?? 'morgan')} /></FaceDial></div>
  {:else}<form onsubmit={e => { e.preventDefault(); void a.next(); }}>
    <div class="stand" class:circled={ring} class:beside style:--s={`${size}px`}>
      {#if beside}<img class="friend" src={people.joss.face} alt="Joss" in:moves.pop={{ from: .6 }} />{/if}
      <span class="you" data-you={face === nobody ? undefined : ''}>{#key face}<img src={face} alt="" in:moves.pop={{ from: .86 }} />{/key}</span>
      {#each [['jellyfin', a.jellyfin === 'on', 38], ['trakt', a.trakt === 'on', 142]] as [id, on, turn] (id)}{#if on && a.at >= ways.find(w => w.id === a.way)!.steps.indexOf('services')}<b in:moves.pop={{ from: .3 }} style:--turn={`${turn}deg`}><Icon name={id as 'jellyfin'} size={20} /></b>{/if}{/each}
      {#if ring}{#each { length: N } as _, i}<i class:on={a.total * N > i} style:--turn={`${i * 360 / N}deg`} style:--out={`${out}px`}><img src={tall(allTitles[(i * 5) % 12].id)} alt="" /></i>{/each}{/if}
    </div>
    <Swap on={a.step}>{#snippet children(step)}<div class="step"><header><h1>{a.title}</h1>{#if a.line}<p>{a.line}</p>{/if}</header>
      {#if step !== 'history'}<Swap on={a.ask} how="push">{#snippet children(_)}<Body {step} faced />{/snippet}</Swap>{:else}<div class="counts">{#each a.imports as k}<span><Icon name={k} size={18} /><strong class="nums">{Math.round(a.done[k] * { jellyfin: 2316, trakt: 1284 }[k]).toLocaleString()}</strong></span>{/each}</div>{/if}</div>{/snippet}</Swap>
    {#if a.error}<p class="wrong" role="alert" in:moves.pop>{a.error}</p>{/if}<div class="steps"><Steps /></div></form>{/if}{/snippet}</Swap>
</div>{/if}
<style>
  .scenes { position: absolute; inset: 0; overflow: hidden; } .scenes img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; } .scenes i { position: absolute; inset: 0; background: linear-gradient(rgb(0 0 0 / .25), rgb(0 0 0 / .72)); }
  .room { position: absolute; inset: 0; display: grid; align-items: safe center; padding: 72px 0 96px; overflow-x: clip; } .dial { display: grid; gap: 40px; text-align: center; min-width: 0; } h2 { font: 650 16px/24px var(--font-sans); color: rgb(255 255 255 / .86); }
  form { display: grid; justify-items: center; gap: 32px; width: min(360px, calc(100vw - 40px)); margin-inline: auto; } .steps { width: 100%; } .step { display: grid; gap: 24px; } header { display: grid; gap: 8px; text-align: center; } h1 { font: 850 28px/32px var(--font-sans); letter-spacing: -.03em; text-shadow: 0 2px 14px rgb(0 0 0 / .4); text-wrap: balance; } p { font: 500 14px/20px var(--font-sans); color: rgb(255 255 255 / .82); text-wrap: balance; } .wrong { color: #ff9aa2; text-align: center; font: var(--title); }
  .stand { position: relative; width: var(--s); height: var(--s); margin-block: 0; transition: margin var(--move), translate var(--move); } .circled { margin-block: 56px 48px; } .beside { translate: calc(var(--s) * .3) 0; } .stand > .you, .friend { position: absolute; inset: 0; } .you img, .friend { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; display: block; position: absolute; inset: 0; box-shadow: 0 0 0 3px rgb(255 255 255 / .9), 0 16px 40px rgb(0 0 0 / .45); } .friend { left: calc(var(--s) * -.6); scale: .86; transform-origin: 100% 60%; z-index: 0; } .you { z-index: 1; }
  b { position: absolute; z-index: 3; left: 50%; top: 50%; width: 44px; height: 44px; margin: -22px; border-radius: 50%; background: #10131b; box-shadow: 0 0 0 3px #fff; display: grid; place-items: center; translate: calc(cos(var(--turn)) * var(--s) / 2) calc(sin(var(--turn)) * var(--s) / 2); }
  .stand > i { position: absolute; left: 50%; top: 50%; width: 22px; height: 40px; margin: -20px -11px; border-radius: 7px; overflow: hidden; background: rgb(255 255 255 / .1); transform: rotate(var(--turn)) translateY(calc(var(--out) * -1)); } .stand > i img { width: 100%; height: 100%; object-fit: cover; opacity: 0; scale: 1.4; transition: opacity .5s ease, scale var(--move); } .stand > i.on img { opacity: 1; scale: 1; }
  .counts { display: flex; justify-content: center; gap: 24px; } .counts span { display: flex; align-items: center; gap: 8px; } .counts strong { font: 850 20px/28px var(--font-sans); }
</style>
