<!-- The household as a stack of faces. Everything about being you happens in one line, sideways. -->
<script lang="ts">
  import Shell from '../parts/Shell.svelte'; import WithNav from '../parts/WithNav.svelte'; import Asks from '../parts/Asks.svelte'; import Group from '../parts/Group.svelte'; import PersonRow from '../parts/PersonRow.svelte'; import NewsRow from '../parts/NewsRow.svelte'; import FaceStack from '../../../system/FaceStack.svelte'; import Button from '../../../components/Button.svelte'; import SegmentedControl from '../../../components/SegmentedControl.svelte'; import { useHub } from '../system/hub.svelte'; import { statusLabel } from '../system/words'; import { household } from '../../shared/data';
  const hub = useHub(); let who = $state(false), how = $state(false), line: HTMLElement; const faces = $derived(household.map(p => p.id === hub.profile ? { ...p, status: hub.status } : p)); $effect(() => { if (who) how = false; });
</script>
<svelte:window onpointerdown={e => { if (how && !line?.contains(e.target as Node)) how = false; }} />
<Shell label="You"><WithNav>{#snippet children(nav)}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions --><header class:who class:how bind:this={line} onkeydown={e => { if (e.key === 'Escape' && how) { e.stopPropagation(); how = false; } }}>
    <button type="button" class="name" inert={who || how} aria-expanded={how} aria-label={`${hub.me.name}, ${statusLabel[hub.status]}. Change status or log out`} onclick={() => how = true}><span class="two"><strong>{hub.me.name}</strong><span>{statusLabel[hub.status]}</span></span></button>
    <nav inert={who || how}><span class="bell"><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'bell', label: `Inbox, ${hub.unread} unread` }} onclick={e => nav.go({ kind: 'inbox' }, e)} />{#if hub.unread}<u></u>{/if}</span><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'settings', label: 'Settings' }} onclick={e => nav.go({ kind: 'settings' }, e)} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'close', label: 'Close' }} onclick={() => hub.right = false} /></nav>
    <div class="status" inert={!how}><SegmentedControl label="Your status" value={hub.status} onchange={v => { hub.status = v as typeof hub.status; how = false; }} options={[{ value: 'online', label: 'Online' }, { value: 'away', label: 'Away' }, { value: 'busy', label: 'Busy' }, { value: 'offline', label: 'Hidden' }]} /><Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'logout', label: 'Log out' }} /></div>
    <div class="faces"><FaceStack people={faces} bind:value={hub.profile} bind:open={who} tight={how} /></div>
  </header>
  {#if hub.asks.length || hub.answered}<Group><Asks /></Group>{/if}
  <Group title="Friends" count={hub.online.length || undefined} i={1}>{#each hub.friends.slice(0, 6) as person (person.id)}<PersonRow {person} />{/each}</Group>
  {#if hub.unread}<Group title="New" count={hub.unread} i={2}>{#each hub.news.filter(n => n.unread) as item (item.id)}<NewsRow {item} />{/each}</Group>{/if}
{/snippet}</WithNav></Shell>
<style>
  header { position: relative; height: 44px; margin-bottom: 0; transition: margin var(--move); } .who { margin-bottom: 16px; } .faces { position: absolute; inset: 0; pointer-events: none; }
  .name, nav, .status { position: absolute; inset-block: 0; display: flex; align-items: center; transition: transform var(--move), opacity var(--action-feedback); } .name { left: 80px; padding: 0; border: 0; background: none; cursor: pointer; } .two strong { font: var(--page-title); line-height: 24px; } nav { right: 0; gap: 8px; }
  .status { left: 52px; right: 0; justify-content: space-between; gap: 4px; opacity: 0; transform: translateX(calc(var(--travel) * -1)); } .who .name, .who nav, .how .name, .how nav { opacity: 0; transform: translateX(calc(var(--travel) * 1.5)); } .how .status { opacity: 1; transform: none; }
  .bell { position: relative; } u { position: absolute; top: 9px; right: 9px; width: 9px; height: 9px; border-radius: 50%; background: var(--accent); box-shadow: 0 0 0 2px #000; }
</style>
