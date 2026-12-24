<!-- Where the way in ends: the everyday demo's home, with the newer layout. No places on the left; search top left, with the
     site's pages in it before you type. -->
<script lang="ts">
  import { onDestroy } from 'svelte'; import { makeMoves, setMoves } from '../../system/feel'; import { feels } from '../../system/trail.svelte'; import Pages from '../../system/Pages.svelte'; import Button from '../../components/Button.svelte';
  import { setHub, setNav, type Nav, type Page as Side } from '../sidebar/system/hub.svelte'; import { Coast, setCoast, takes, type Page } from '../demo/coast.svelte'; import Pill from '../demo/frame/Pill.svelte'; import HubSide from '../demo/frame/HubSide.svelte'; import AppPage from '../demo/pages/AppPage.svelte'; import Find from './parts/Find.svelte'; import { useArrival } from './arrival.svelte';
  const a = useArrival(), coast = new Coast(), moves = makeMoves(feels.push); setCoast(coast); setHub(coast); setMoves(() => moves); onDestroy(() => coast.stop());
  coast.take = { ...takes[1], slim: 'pill' }; coast.profile = a.who; coast.app.still = true; if (a.way !== 'back') coast.setBusy(false);
  const full = (p: Side): Page => p.kind === 'title' ? { kind: 'title', id: p.id } : p.kind === 'friend' ? { kind: 'person', id: p.id } : p.kind === 'party' ? { kind: 'title', id: 'night-ferry' } : p.kind === 'inbox' ? { kind: 'activity' } : p.kind === 'profiles' ? { kind: 'person', id: coast.profile } : p;
  setNav({ go: (p: Side, e?: Event) => coast.app.go(full(p), e), back: () => coast.app.back(), home: () => coast.app.home() } as unknown as Nav);
  let width = $state(innerWidth); const phone = $derived(width < 768), R = $derived(phone || !coast.right ? 0 : 384);
  const left = a.imports.length && a.total < 1 && (a.way === 'invite' || a.way === 'join'), hello = setTimeout(() => {
    if (coast.right || coast.finding) return;
    if (a.way === 'new') coast.say({ art: 'low-sun', text: 'Coast is ready', line: 'Invite someone from settings', go: { kind: 'settings' } });
    else if (left) coast.say({ art: 'winterkeep', text: 'Still bringing things in', line: 'You’ll hear when it’s done', go: { kind: 'activity' } });
    else if (a.way === 'invite' && a.friend) coast.say({ who: 'joss', art: 'night-ferry', text: 'You and Joss are friends', line: 'On Night Ferry right now', go: { kind: 'friend', id: 'joss' } });
  }, 1900); onDestroy(() => clearTimeout(hello));
</script>
<svelte:window bind:innerWidth={width} />
<div class="shell-home" style={moves.css} style:--slide="0px" style:--shift="0px" style:--right={`${R}px`} style:--room={`calc(100vw - 2 * var(--page) - ${R}px)`}>
  <main inert={phone && coast.right}><Pages trail={coast.app} solid>{#snippet children(page)}<AppPage {page} {phone} />{/snippet}</Pages></main>
  {#if coast.app.deep}<span class="back" in:moves.pop><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Back' }} onclick={() => coast.app.back()} /></span>{/if}
  <Find {phone} shift={coast.app.deep} /><HubSide /><Pill {phone} />
</div>
<style>.shell-home { position: absolute; inset: 0; background: #000; } .shell-home :global(.shell[data-side=right]) { --veil: 136%; } main { position: absolute; inset: 0; } .back { position: fixed; z-index: 12; top: 24px; left: var(--page); } @media (max-width: 767px) { .back { top: 20px; } }</style>
