<!--
  Backstage laid out seven ways, and as it is today. The button at the foot goes from one to the next.
  `#2` is a way, `#2-people` a part of it, so the way back of the browser works too. With `?clean` that button is gone.
  `?one` is Backstage as the whole of Coast takes it in: our suggestion, the grid with who is watching on top.
-->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Dock, Edge, Frame, Icon, Stack, Surface, Swap, Switch, screen } from '../../coastal';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import Asking from '../settings/Asking.svelte';
  import Bar from './Bar.svelte';
  import Beside from './Beside.svelte';
  import Parts from './Parts.svelte';
  import { Stage } from './stage.svelte';
  import { ways } from './ways';
  import Within from './Within.svelte';

  const asked = new URLSearchParams(location.search), one = asked.has('one'), clean = one || asked.has('clean'), stage = new Stage(one ? 'backstage' : undefined), { hub } = stage;
  $effect(() => () => hub.stop());
  hub.opens = (id) => stage.page(['automations', id]);
  let telling = $state(false), last = $state(1);
  const { at, way } = $derived(stage), n = $derived(at.n), side = $derived(!!stage.trail.length && !hub.open);
  $effect(() => { if (n) last = n; });
  const step = (by: number) => stage.go(ways[(ways.indexOf(way) + by + ways.length) % ways.length]!.n);
  const covered = $derived(screen.narrow && (side || hub.open)), footed = $derived([1, 2, 3, 4, 7].includes(n) && !stage.deep && !(screen.phone && stage.searching));
  const onkeydown = (event: KeyboardEvent) => {
    const inside = (what: string) => !!(event.target as Element).closest?.(what);
    if (event.defaultPrevented || telling || inside('input, textarea')) return;
    if (event.key === 'Escape' && side) { event.preventDefault(); if (stage.trail.length > 1) stage.back(); else stage.close(); }
    else if (event.key === 'Escape' && stage.auto) stage.page([]);
    const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (by && !one && !stage.deep && !inside('[role=radiogroup], [role=group]')) step(by);
  };
</script>

<svelte:window onhashchange={stage.hear} onscroll={stage.scrolled} {onkeydown} />

{#snippet content()}<Within {stage} />{/snippet}
{#snippet bar()}
  <Dock at="top" shown={!covered && !hub.over} whole={screen.phone && stage.searching} leave={hub.rest}>{#snippet beside(room)}<Stack across><Bar {stage} {room} />{#if hub.corner && !screen.phone}{@render hub.corner()}{/if}</Stack>{/snippet}</Dock>
  {#if !clean && !screen.phone}<Dock at="left" shown={!covered}>{@render switcher()}</Dock>{/if}
  <Dock at="bottom" wide shown={!covered}><Stack center gap="nest">
    {#if !clean && screen.phone && !stage.searching}{@render switcher()}{/if}
    <Swap id={footed ? 'parts' : undefined} what={footed}>{#snippet children(is)}{#if is}<Parts {stage} />{/if}{/snippet}</Swap>
  </Stack></Dock>
{/snippet}
{#snippet names()}{#each ways as { n: one, name } (one)}<Cell label={one ? `${one}. ${name}` : name} pressed={one === n} onclick={() => stage.go(one)} />{/each}{/snippet}
{#snippet switcher()}<Surface fit><Button bare icon="left" label="The way before" onclick={() => step(-1)} /><Button label={n ? `${n}. ${way.name}` : way.name} menu={names} /><Button bare icon="right" label="The next way" onclick={() => step(1)} /><Button bare icon="history" label={n ? 'As it is today' : `Back to ${last}`} pressed={!n} onclick={() => stage.go(n ? 0 : last)} /><Button bare icon="info" label="About this way" opens="dialog" onclick={() => (telling = true)} /></Surface>{/snippet}

{#snippet blur()}<Edge at="right" shade shown={(side || hub.open) && !hub.canvas && (![5, 7].includes(n) || !!stage.deep || screen.narrow)} />{/snippet}
{#snippet sides()}
  <HubSide {hub} />
  <Beside {stage} open={side} />
  <Asking />
{/snippet}
{#snippet pill()}<HubPill {hub} shown={!side && !(screen.phone && (stage.menu || stage.searching))} /><Dock at="top" shown={side}>{#snippet end()}<Surface material="glass" shape="circle" label="Close" onclick={stage.close}><Icon name="close" /></Surface>{/snippet}</Dock>{/snippet}
{#snippet toast()}<Dialog bind:open={telling} title={n ? `${n}. ${way.name}` : way.name} message={way.line}>
  <Cells material="fill"><Cell icon="plus" label="Good" line={way.good} long /><Cell icon="minus" label="Less good" line={way.bad} long />{#if n}<Cell icon="moon" label="Nobody is watching"><Switch bind:on={stage.more.quiet} /></Cell>{/if}</Cells>
  {#snippet actions()}<Button tinted label="Got it" onclick={() => (telling = false)} />{/snippet}
</Dialog>{/snippet}

<Frame {content} {bar} {blur} hub={sides} {pill} {toast} />
