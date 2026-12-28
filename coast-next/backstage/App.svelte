<!--
  Backstage laid out six ways, and as it is today. The button at the foot goes from one to the next.
  `#2` is a way, `#2-people` a part of it, so the way back of the browser works too. With `?clean` that button is gone.
-->
<script lang="ts">
  import { Button, Cell, Cells, Dialog, Dock, Edge, Frame, Group, Icon, Segmented, Side, Stack, Surface, Swap, Switch, screen, type IconName, type SidePage } from '../../coastal';
  import HubPill from '../hub/HubPill.svelte';
  import HubSide from '../hub/HubSide.svelte';
  import Whole from '../settings/server/Backstage.svelte';
  import Asking from '../settings/Asking.svelte';
  import Bar from './Bar.svelte';
  import Detail from './Detail.svelte';
  import Place from './Place.svelte';
  import { Stage } from './stage.svelte';
  import { rooms, type RoomId } from './things.svelte';
  import { ways } from './ways';

  const clean = new URLSearchParams(location.search).has('clean'), stage = new Stage(), { hub } = stage;
  $effect(() => () => hub.stop());
  hub.opens = (id) => stage.page(['automations', id]);
  let telling = $state(false), last = $state(1);
  const { at, way } = $derived(stage), n = $derived(at.n), side = $derived(!!stage.trail.length && !hub.open);
  $effect(() => { if (n) last = n; });
  const step = (by: number) => stage.go(ways[(ways.indexOf(way) + by + ways.length) % ways.length]!.n);
  const titleOf = (id: string) => id === 'backstage' ? 'Backstage' : id === 'needs' ? 'Needs you' : id.startsWith('room/') ? rooms.find((one) => `room/${one.id}` === id)!.name : id.startsWith('hook/') ? 'Webhook' : stage.thing(id)?.name ?? '';
  const pageOf = (id: string): SidePage => ({ id, title: titleOf(id), art: stage.thing(id)?.shape === 'wide' ? stage.thing(id)!.art : undefined, content: detail });
  const page = $derived(stage.trail[0] ? pageOf(stage.trail[0]) : undefined), deeper = $derived(stage.trail.length > 1 ? pageOf(stage.trail.at(-1)!) : undefined);
  const parts = rooms.map(({ id, name, icon }) => ({ value: id as string, label: name, icon }));
  const covered = $derived(screen.narrow && (side || hub.open)), footed = $derived([1, 2, 3, 4].includes(n) && !stage.deep && !(screen.phone && stage.searching));
  const stood = $derived(n === 2 ? at.room : stage.stands);
  /** What there is to add in a part. */
  const adds = $derived(({ people: ['Invite someone', 'invites'], messages: ['Write to everyone', 'tell'], upkeep: ['New automation', 'own'], library: ['Another server', 'another'] } as Partial<Record<RoomId, [string, string]>>)[stood]);
</script>

<svelte:window onhashchange={stage.hear} onscroll={stage.scrolled} onkeydown={(event) => { if (event.defaultPrevented || telling || (event.target as Element).closest?.('[role=radiogroup], [role=group], input, textarea')) return; if (event.key === 'Escape' && side) { event.preventDefault(); if (stage.trail.length > 1) stage.back(); else stage.close(); } const by = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (by && !stage.deep) step(by); }} />

{#snippet detail(_: boolean, page: SidePage)}<Detail id={page.id} {stage} />{/snippet}
{#snippet content()}<Swap by={stage.deep ? 'push' : undefined} id={stage.deep ? `${n} in` : `${n} ${n === 2 ? at.room : ''}`} what={{ deep: stage.deep, n, room: at.room }}>{#snippet children({ deep, n, room })}
  {#if deep}<Whole {hub} path={deep} onpath={stage.page} />{:else}<Place {stage} {n} {room} />{/if}
{/snippet}</Swap>{/snippet}
{#snippet bar()}
  <Dock at="top" shown={!covered && !hub.over} whole={screen.phone && stage.searching} leave={hub.rest}>{#snippet beside(room)}<Stack across><Bar {stage} {room} />{#if hub.corner && !screen.phone}{@render hub.corner()}{/if}</Stack>{/snippet}</Dock>
  {#if !clean && !screen.phone}<Dock at="left" shown={!covered}>{@render switcher()}</Dock>{/if}
  <Dock at="bottom" wide shown={!covered}><Stack center gap="nest">
    {#if !clean && screen.phone && !stage.searching}{@render switcher()}{/if}
    <Swap id={footed ? 'parts' : undefined} what={footed}>{#snippet children(is)}{#if is}<Stack center><Group>
      <Segmented label="Parts of Backstage" options={parts} item={part} bind:value={() => stood, (to) => stage.jump(to as RoomId)} />
      {#if adds && !screen.phone}<Button bare icon="plus" label={adds[0]} onclick={() => stage.open(adds[1])} />{/if}
    </Group></Stack>{/if}{/snippet}</Swap>
  </Stack></Dock>
{/snippet}
<!-- Six words are more than a phone has room for, so there only the chosen one says its name. -->
{#snippet part({ value, label, icon }: { value: string; label: string; icon?: IconName })}{#if !screen.phone}{label}{:else}<Stack across gap="tight"><Icon name={icon!} />{#if value === stood}{label}{/if}</Stack>{/if}{/snippet}
{#snippet names()}{#each ways as { n: one, name } (one)}<Cell label={one ? `${one}. ${name}` : name} pressed={one === n} onclick={() => stage.go(one)} />{/each}{/snippet}
{#snippet switcher()}<Surface fit><Button bare icon="left" label="The way before" onclick={() => step(-1)} /><Button label={n ? `${n}. ${way.name}` : way.name} menu={names} /><Button bare icon="right" label="The next way" onclick={() => step(1)} /><Button bare icon="history" label={n ? 'As it is today' : `Back to ${last}`} pressed={!n} onclick={() => stage.go(n ? 0 : last)} /><Button bare icon="info" label="About this way" opens="dialog" onclick={() => (telling = true)} /></Surface>{/snippet}

{#snippet blur()}<Edge at="right" shade shown={(side || hub.open) && !hub.canvas} />{/snippet}
{#snippet sides()}
  <HubSide {hub} />
  <Side label="Backstage" open={side} onclose={screen.narrow || n === 6 ? stage.close : undefined} {page} {deeper} back={deeper ? stage.back : undefined}>{#snippet children()}{/snippet}</Side>
  <Asking />
{/snippet}
{#snippet pill()}<HubPill {hub} shown={!side && !(screen.phone && (stage.menu || stage.searching))} /><Dock at="top" shown={side}>{#snippet end()}<Surface material="glass" shape="circle" label="Close" onclick={stage.close}><Icon name="close" /></Surface>{/snippet}</Dock>{/snippet}
{#snippet toast()}<Dialog bind:open={telling} title={n ? `${n}. ${way.name}` : way.name} message={way.line}>
  <Cells material="fill"><Cell icon="plus" label="Good" line={way.good} long /><Cell icon="minus" label="Less good" line={way.bad} long />{#if n}<Cell icon="moon" label="Nobody is watching"><Switch bind:on={stage.more.quiet} /></Cell>{/if}</Cells>
  {#snippet actions()}<Button tinted label="Got it" onclick={() => (telling = false)} />{/snippet}
</Dialog>{/snippet}

<Frame {content} {bar} {blur} hub={sides} {pill} {toast} />
