<!-- Top right. The dynamic pill is you, your party and the news. In the Pill take the film gets a pill of its own
     around it: that whole surface is the small player, and the dynamic pill keeps its corner and goes on as always. -->
<script lang="ts">
  import Plate from '../../system/Plate.svelte'; import Living, { melting } from '../../system/Living.svelte'; import Face from '../../system/Face.svelte'; import Faces from '../../system/Faces.svelte'; import Count from '../../system/Count.svelte'; import Button from '../../components/Button.svelte'; import Copy from './Copy.svelte'; import Disc from './Disc.svelte'; import Time from './Time.svelte'; import { slot } from './slots'; import { pull } from './pull';
  import { useMoves } from '../../system/feel'; import { people, wide } from '../shared/data'; import { clock } from '../sidebar/system/hub.svelte'; import { usePlayer } from './player.svelte';
  let { phone }: { phone: boolean } = $props();
  const p = usePlayer(), moves = useMoves(), melt = melting(moves); let inner = $state(0), timer: ReturnType<typeof setTimeout>, box: HTMLElement;
  const toast = $derived(p.toast), n = $derived(p.way === 'pill' && !p.big ? p.now : null), invite = $derived(p.invite), room = $derived(p.joined), open = $derived(p.unfolded && !!n);
  const between = $derived(p.way === 'pill' && !!p.now && p.wide.current > .03 && p.wide.current < .92), hidden = $derived(p.right || p.asleep && !toast);
  const art = $derived(toast?.art ?? (toast ? undefined : invite || room ? 'night-ferry' : undefined));
  // A pill for as long as what it says fits one. It grows wider first, and only then taller.
  // At rest it is only the picture and the button you need. The name and the line come when it grows.
  const slim = $derived(p.film ? (phone ? 108 : 148) : phone ? 164 : 152), rest = $derived(inner + slim), W = $derived(open ? (phone ? innerWidth - 32 : 384) : toast ? inner + 8 : rest), H = $derived(open ? (p.film ? 216 : 132) : 56);
  $effect(() => { if (inner) p.pill = n ? inner + slim : inner; });
  function press(e: MouseEvent) { if (toast) { const go = toast.go; p.hush(); p.open(go, e); } else { p.unfolded = false; p.open(); } }
  function answer(yes: boolean) { const ask = toast?.ask; if (ask) p.answer(ask, yes); p.hush(); }
  const over = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (n && !open && !(e.target as HTMLElement).closest('.pill')) timer = setTimeout(() => p.unfolded = true, 140); };
  const far = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; clearTimeout(timer); if (open) timer = setTimeout(() => { if (!p.held) p.unfolded = false; }, 420); };
</script>
<svelte:window onpointerdown={e => { if (open && !box.contains(e.target as Node)) p.unfolded = false; }} />
<div class="top" class:tucked={hidden} inert={hidden} bind:this={box} onpointerover={over} onpointerleave={far} role="presentation">
  {#if n}<div class="mini" class:open class:song={!p.film} class:quiet={!!toast && !open} class:between in:moves.pop out:moves.pop={{ from: 1 }} style:--corner={`${inner + 4}px`} role="group" aria-label={`Player, ${n.track}`}
    onpointerdown={e => { if (!(e.target as HTMLElement).closest('input')) pull(e, p, undefined, 'down', true); }}>
    <Living size={{ w: W, h: H }} lifted><div class="fill">{#if !p.film}<img class="cover" src={wide(n.id)} alt="" />{/if}
    {#if p.film}<span class="film" class:away={p.flying} {@attach slot('home')}><Copy /></span>{/if}<i class="shade"></i><button type="button" class="whole" aria-label="Open the player" onclick={() => phone && !open ? p.unfolded = true : p.full_()}></button>
    <div class="foot">{#if !p.film}<span class="disc" class:away={p.flying} {@attach slot('home')}><Disc id={n.id} size={44} spin={p.spin} /></span>{/if}{#if open}<span class="say" in:melt><Time look={false} onname={() => p.full_()} /></span>{/if}
      <span class="acts">{#if n.party}{#if open}<Button actionSize="regular" contentSpec={{ text: 'Leave', icon: 'logout' }} onclick={() => p.end()} />{/if}{:else}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: n.playing ? 'pause' : 'play', label: n.playing ? 'Pause' : 'Play' }} onclick={() => p.toggle()} />{#if !p.film}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'right', label: 'Next song' }} onclick={() => p.forward()} />{/if}{#if open}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'stop', label: 'Stop' }} onclick={() => p.end()} />{/if}{/if}</span></div></div></Living>
  </div>{/if}
  <div class="pill" class:set={!!n} role="status" onpointerenter={() => { if (toast) p.hold(); }} onpointerleave={() => { if (toast) p.release(); }}>
    <Living size={inner ? { w: inner, h: 48 } : undefined} lifted={!!toast && !n}><div class="fill"><Plate radius="24px" src={art && wide(art)} strength={.8} label={toast ? `${toast.text}, ${toast.line}` : 'Open your hub'} onclick={press}>
      <div class="in" class:talk={!!toast} bind:offsetWidth={inner}>
        {#if toast}{#key toast.id}<span class="row" in:melt>{#if toast.who}<Face person={people[toast.who]} size={36} dot={false} />{:else if toast.art}<img src={wide(toast.art)} alt="" />{/if}<span class="two"><strong>{toast.text}</strong><span>{toast.line}</span></span>
          {#if toast.ask}<span class="acts"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: `Accept, ${toast.text}` }} onclick={() => answer(true)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${toast.text}` }} onclick={() => answer(false)} /></span>{/if}</span>{/key}
        {:else}
          {#if invite || room}<span class="live" in:melt>{#if !n || !phone}<img class="still" src={wide('night-ferry')} alt="" />{/if}{#if invite}<b class="nums gold">{clock(invite.seconds)}</b>{:else}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
          <span class="you"><Face person={{ ...p.me, status: p.status }} size={36} />{#if p.waiting && !invite}<span class="n"><Count value={p.waiting} /></span>{/if}</span>
        {/if}
      </div>
    </Plate></div></Living>
  </div>
</div>
<style>
  .top { position: fixed; z-index: 26; top: 20px; right: 20px; transition: opacity var(--action-feedback), transform var(--move); transform-origin: 100% 0; } .tucked { opacity: 0; transform: scale(.8); pointer-events: none; }
  .pill { position: relative; width: max-content; margin-left: auto; transition: translate var(--move); } .pill.set { translate: -4px 4px; } .fill { position: absolute; inset: 0; border-radius: inherit; }
  .in { position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 12px; height: 48px; padding-inline: 6px; width: max-content; box-sizing: border-box; }
  .mini { position: absolute; top: 0; right: 0; transform-origin: 100% 0; transition: opacity var(--action-feedback); touch-action: none; user-select: none; } .between { opacity: 0; } .film, .cover { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; } .cover { width: 100%; height: 100%; opacity: .8; } .film { background: #0b0e15; } .film.away { opacity: 0; }
  .shade { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: linear-gradient(90deg, rgb(0 0 0 / .1), rgb(0 0 0 / .4)); box-shadow: inset 0 0 0 .5px rgb(255 255 255 / .12), inset 0 1px 1px -.5px rgb(255 255 255 / .5), inset 0 -1px 1px -.5px rgb(255 255 255 / .2); transition: background var(--action-feedback); } .open:not(.song) .shade { background: linear-gradient(transparent 36%, rgb(0 0 0 / .78)); }
  .whole { position: absolute; inset: 0; border: 0; background: none; border-radius: inherit; cursor: pointer; }
  .foot { position: absolute; left: 18px; right: calc(var(--corner) + 8px); bottom: 6px; height: 44px; display: flex; align-items: center; gap: 10px; transition: left var(--move), right var(--move), bottom var(--move), opacity var(--action-feedback); pointer-events: none; } .foot > :global(:not(.disc)) { pointer-events: auto; } .song .foot { left: 6px; } .open .foot { left: 18px; right: 12px; bottom: 12px; } .quiet .foot { opacity: 0; } .acts { display: flex; gap: 6px; margin-left: auto; } .say { flex: 1; min-width: 0; display: flex; } .disc { flex: none; border-radius: 50%; } .disc.away { opacity: 0; }
  .talk { right: auto; left: 0; width: min(368px, calc(100vw - 48px)); } .row { display: flex; align-items: center; gap: 12px; width: 100%; } .row .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; flex: none; } .still { width: 52px; border-radius: 99px; }
  .live { display: flex; align-items: center; gap: 10px; white-space: nowrap; } .gold { font: 800 14px/20px var(--font-sans); color: #ffe2a6; text-shadow: 0 1px 6px rgb(0 0 0 / .8); }
  .you { position: relative; display: block; } .n { position: absolute; top: -5px; left: -8px; } .n :global(.count) { background: #3a4052; box-shadow: 0 0 0 2px #0b0e15; }
  @media (max-width: 767px) { .song:not(.open) :is(.foot, .acts) { gap: 1px; } .foot { right: calc(var(--corner) + 2px); } .top { right: 16px; top: 16px; } }
</style>
