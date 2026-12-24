<!-- The button that opens the hub, and it is alive: a party, a record playing, or something that just happened.
     Whatever it is showing is the first thing in the hub when it opens. -->
<script lang="ts">
  import Plate from '../../../system/Plate.svelte'; import Face from '../../../system/Face.svelte'; import Faces from '../../../system/Faces.svelte'; import Count from '../../../system/Count.svelte'; import Button from '../../../components/Button.svelte';
  import { useMoves } from '../../../system/feel'; import { people, wide } from '../../shared/data'; import { clock } from '../../sidebar/system/hub.svelte'; import { useCoast } from '../coast.svelte';
  let { phone }: { phone: boolean } = $props();
  const coast = useCoast(), moves = useMoves(); let inner = $state(0);
  const toast = $derived(coast.toast), party = $derived(coast.invite || coast.joined), hidden = $derived(coast.right || coast.picking || phone && coast.left);
  const art = $derived(toast?.art ?? (toast ? undefined : party ? 'night-ferry' : coast.music?.id)), said = $derived(toast ? `${toast.text}, ${toast.line}` : 'Open your hub');
  $effect(() => { if (inner) coast.pill = inner; });
  function press(e: MouseEvent) { if (toast) { const go = toast.go; coast.hush(); coast.open(go, e); } else coast.open(); }
  function answer(yes: boolean) { const ask = toast?.ask; if (ask) coast.answer(ask, yes); coast.hush(); }
</script>
<div class="pill" class:hidden inert={hidden} style:width={inner ? `${inner}px` : undefined} role="status" onpointerenter={() => toast && coast.hold()} onpointerleave={() => toast && coast.release()}>
  <Plate radius="24px" src={art && (toast || party) ? wide(art) : undefined} strength={.8} label={said} onclick={press}>
    <div class="in" class:talk={!!toast} bind:offsetWidth={inner}>
      {#if toast}{#key toast.id}<span class="row" in:moves.pop>{#if toast.who}<Face person={people[toast.who]} size={36} dot={false} />{:else if toast.art}<img src={wide(toast.art)} alt="" />{/if}<span class="two"><strong>{toast.text}</strong><span>{toast.line}</span></span>
        {#if toast.ask}<span class="acts"><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'check', label: `Accept, ${toast.text}` }} onclick={() => answer(true)} /><Button actionSize="small" iconShape="circle" contentSpec={{ icon: 'close', label: `Decline, ${toast.text}` }} onclick={() => answer(false)} /></span>{/if}</span>{/key}
      {:else}
        {#if party}<span class="live" in:moves.pop><img class="film" src={wide('night-ferry')} alt="" />{#if coast.invite}<b class="nums gold">{clock(coast.invite.seconds)}</b>{:else if !phone}<Faces list={[people.joss, people.devi]} size={28} />{/if}</span>{/if}
        {#if coast.music && !(phone && party)}<span class="live" in:moves.pop><img src={wide(coast.music.id)} alt="" />{#if !party && !phone}<strong>{coast.music.track}</strong>{/if}<span class="beat" class:still={!coast.music.playing}><i></i><i></i><i></i></span></span>{/if}
        {#if coast.take.slim === 'pill' && !phone && !party && !coast.music}<span class="live" in:moves.pop><Faces list={coast.online} size={28} max={3} /></span>{/if}
        <span class="you"><Face person={{ ...coast.me, status: coast.status }} size={36} />{#if coast.waiting && !party}<span class="n"><Count value={coast.waiting} /></span>{/if}</span>
      {/if}
    </div>
  </Plate>
</div>
<style>
  .pill { position: fixed; z-index: 22; top: 20px; right: 20px; height: 48px; border-radius: 24px; background: rgb(8 10 15 / .5); backdrop-filter: blur(20px) saturate(1.4); transition: width var(--move), opacity var(--action-feedback), transform var(--move); transform-origin: 100% 50%; } .hidden { opacity: 0; transform: scale(.8); pointer-events: none; }
  .pill :global(.plate) { overflow: clip; overflow-clip-margin: 8px; } .in { position: absolute; right: 0; top: 0; display: flex; align-items: center; gap: 12px; height: 48px; padding-inline: 6px; width: max-content; box-sizing: border-box; }
  .talk { right: auto; left: 0; width: min(368px, calc(100vw - 40px)); } .row { display: flex; align-items: center; gap: 12px; width: 100%; } .row .two { flex: 1; text-shadow: 0 1px 6px rgb(0 0 0 / .6); } img { width: 36px; height: 36px; border-radius: 50%; object-fit: cover; display: block; flex: none; } .film { width: 52px; border-radius: 99px; } .acts { display: flex; gap: 4px; padding-right: 2px; }
  .live { display: flex; align-items: center; gap: 10px; white-space: nowrap; } .live strong { font: var(--title); text-shadow: 0 1px 6px rgb(0 0 0 / .6); } .gold { font: 800 14px/20px var(--font-sans); color: #ffe2a6; text-shadow: 0 1px 6px rgb(0 0 0 / .8); }
  .you { position: relative; display: block; } .n { position: absolute; top: -5px; left: -8px; } .n :global(.count) { background: #3a4052; box-shadow: 0 0 0 2px #0b0e15; }
  .beat { display: flex; align-items: center; gap: 3px; height: 16px; } .beat i { width: 3px; height: 100%; border-radius: 9px; background: #fff; transform-origin: 50%; animation: beat 1s ease-in-out infinite alternate; } .beat i:nth-child(2) { animation-duration: .7s; } .beat i:nth-child(3) { animation-duration: 1.2s; } .still i { animation: none; scale: 1 .25; } @keyframes beat { from { scale: 1 .25; } to { scale: 1 1; } }
  @media (prefers-reduced-motion: reduce) { .beat i { animation: none; scale: 1 .6; } }
  @media (max-width: 767px) { .pill { right: 16px; top: 16px; } }
</style>
