<!-- The live pill, with what is playing in it. In the Pill take it is the small player: come near and it opens out
     into the same cell the hub starts with. In the others the player has its own place, and the pill is only you, your party and news. -->
<script lang="ts">
  import Plate from '../../system/Plate.svelte'; import Face from '../../system/Face.svelte'; import Faces from '../../system/Faces.svelte'; import Count from '../../system/Count.svelte'; import Button from '../../components/Button.svelte'; import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import NowCell from './NowCell.svelte'; import { slot } from './slots';
  import { useMoves } from '../../system/feel'; import { people, wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import { usePlayer } from './player.svelte';
  let { phone }: { phone: boolean } = $props();
  const p = usePlayer(), moves = useMoves(); let inner = $state(0), timer: ReturnType<typeof setTimeout>, box: HTMLElement;
  const toast = $derived(p.toast), n = $derived(p.way === 'pill' && !p.big ? p.now : null), invite = $derived(p.invite), room = $derived(p.joined && !n?.party), open = $derived(p.unfolded && !!n && !toast);
  const between = $derived(p.way === 'pill' && !!p.now && p.wide.current > .03 && p.wide.current < .92), hidden = $derived(p.right || p.asleep && !toast || between);
  const art = $derived(toast?.art ?? (toast ? undefined : invite || room ? 'night-ferry' : undefined)), W = $derived(phone ? innerWidth - 32 : 360);
  $effect(() => { if (inner) p.pill = inner; });
  function press(e: MouseEvent) { if (toast) { const go = toast.go; p.hush(); p.open(go, e); } else { p.unfolded = false; p.open(); } }
  function answer(yes: boolean) { const ask = toast?.ask; if (ask) p.answer(ask, yes); p.hush(); }
  const near = (e: PointerEvent) => { if (toast) p.hold(); if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (n && !open && (e.target as HTMLElement).closest('.in') && !(e.target as HTMLElement).closest('.you')) timer = setTimeout(() => p.unfolded = true, 140); };
  const far = (e: PointerEvent) => { if (toast) p.release(); if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (open) timer = setTimeout(() => { if (!p.held) p.unfolded = false; }, 420); };
</script>
<svelte:window onpointerdown={e => { if (open && !box.contains(e.target as Node)) p.unfolded = false; }} />
<div class="pill" class:tucked={hidden} class:open inert={hidden} bind:this={box} style:width={open ? `${W}px` : inner ? `${inner}px` : undefined} style:height={open ? `${p.film ? 202 : 96}px` : undefined} role="status" onpointerover={near} onpointerleave={far}>
  <i class="back"></i><div class="low"><Plate radius="24px" src={art && wide(art)} strength={.8} label={toast ? `${toast.text}, ${toast.line}` : 'Open your hub'} onclick={press}>
    <div class="in" class:talk={!!toast} bind:offsetWidth={inner}>
      {#if toast}{#key toast.id}<span class="row" in:moves.pop>{#if toast.who}<Face person={people[toast.who]} size={36} dot={false} />{:else if toast.art}<img src={wide(toast.art)} alt="" />{/if}<span class="two"><strong>{toast.text}</strong><span>{toast.line}</span></span>
        {#if toast.ask}<span class="acts"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: `Accept, ${toast.text}` }} onclick={() => answer(true)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${toast.text}` }} onclick={() => answer(false)} /></span>{/if}</span>{/key}
      {:else}
        {#if invite || room}<span class="live" in:moves.pop><img class="film" src={wide('night-ferry')} alt="" />{#if invite}<b class="nums gold">{clock(invite.seconds)}</b>{:else}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
        {#if n}<span class="live on-now" in:moves.pop><button type="button" class="window" class:round={n.kind === 'record'} class:away={p.flying} aria-label="Open the player" onclick={() => phone ? p.unfolded = true : p.full_()} {@attach slot('home')}>{#if n.kind === 'film'}<Copy />{:else}<Disc id={n.id} size={36} spin={p.spin} />{/if}</button>
          {#if !phone && !invite}<button type="button" class="name" tabindex="-1" onclick={() => p.full_()}>{n.track}</button>{/if}{#if n.party}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
        <span class="you"><Face person={{ ...p.me, status: p.status }} size={36} />{#if p.waiting && !invite && !n}<span class="n"><Count value={p.waiting} /></span>{/if}</span>
      {/if}
    </div>
  </Plate></div>
  {#if open}<div class="card" style:width={`${W}px`} out:moves.pop={{ from: 1 }}><NowCell where="card" /><button type="button" class="me" aria-label="Open your hub" onclick={press}><Face person={{ ...p.me, status: p.status }} size={36} /></button></div>{/if}
</div>
<style>
  .pill { position: fixed; z-index: 26; top: 20px; right: 20px; height: 48px; border-radius: 24px; transition: width var(--move), height var(--move), opacity var(--action-feedback), transform var(--move); transform-origin: 100% 0; } .tucked { opacity: 0; transform: scale(.8); pointer-events: none; } .back, .low { position: absolute; inset: 0; border-radius: inherit; transition: opacity var(--action-feedback); } .back { background: rgb(8 10 15 / .5); backdrop-filter: blur(20px) saturate(1.4); } .open :is(.back, .low) { opacity: 0; pointer-events: none; }
  .low :global(.plate) { overflow: clip; overflow-clip-margin: 8px; } .in { position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 12px; height: 48px; padding-inline: 6px; width: max-content; box-sizing: border-box; } .card { position: absolute; top: 0; right: 0; border-radius: 24px; } .me { position: absolute; z-index: 2; top: 6px; right: 6px; border: 0; padding: 0; background: none; border-radius: 50%; cursor: pointer; }
  .talk { right: auto; left: 0; width: min(368px, calc(100vw - 40px)); } .row { display: flex; align-items: center; gap: 12px; width: 100%; } .row .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; flex: none; } .film { width: 52px; border-radius: 99px; } .acts { display: flex; gap: 4px; padding-right: 2px; }
  .live { display: flex; align-items: center; gap: 10px; white-space: nowrap; } .window { position: relative; width: 64px; height: 36px; border: 0; padding: 0; border-radius: 18px; overflow: hidden; background: #0b0e15; cursor: pointer; } .window.round { width: 36px; border-radius: 50%; } .window.away { opacity: 0; } .name { border: 0; background: none; padding: 0; font: var(--title); max-width: 180px; overflow: hidden; text-overflow: ellipsis; cursor: pointer; } .gold { font: 800 14px/20px var(--font-sans); color: #ffe2a6; text-shadow: 0 1px 6px rgb(0 0 0 / .8); }
  .you { position: relative; display: block; } .n { position: absolute; top: -5px; left: -8px; } .n :global(.count) { background: #3a4052; box-shadow: 0 0 0 2px #0b0e15; }
  @media (max-width: 767px) { .pill { right: 16px; top: 16px; } }
</style>
