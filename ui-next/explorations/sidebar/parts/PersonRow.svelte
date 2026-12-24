<!-- NEW. A friend and what they are doing, lying on the art of it. -->
<script lang="ts">
  import Plate from '../../shared/Plate.svelte';
  import Face from '../../../system/Face.svelte';
  import Icon from '../../../components/internal/Icon.svelte';
  import Button from '../../../components/Button.svelte';
  import { titles, kindIcon, doing, type Person } from '../../shared/data';
  import { useHub, useNav } from '../system/hub.svelte';
  let { person, act = true, ring = true }: { person: Person; act?: boolean; ring?: boolean } = $props();
  const hub = useHub(), nav = useNav();
  const t = $derived(person.title ? titles[person.title] : undefined);
  const off = $derived(person.status === 'offline');
</script>
<Plate art={person.title} strength={off ? .3 : .95} label={`${person.name}, ${t ? `${off ? 'last' : doing[t.kind].toLowerCase()} ${t.name}` : person.status}`} onclick={e => nav.go({ kind: 'friend', id: person.id }, e)}>
  <div class="row">
    <Face {person} size={40} {ring} dim={off} />
    <span class="two"><strong>{person.name}</strong><span>{#if t && !off}{t.name}{:else if t}{person.seen}{:else}Online{/if}</span></span>
    {#if act && person.party && !hub.joined}<Button actionSize="badge" contentSpec={{ text: 'Join' }} onclick={() => hub.joined = true} />
    {:else if t && !off}<i class="kind"><Icon name={kindIcon[t.kind]} /></i>{/if}
  </div>
</Plate>
<style>
  .row { display: flex; align-items: center; gap: 12px; height: var(--row); padding-inline: 8px 12px; }
  .two { flex: 1; } .two :is(strong, span) { text-shadow: 0 1px 6px rgb(0 0 0 / .45); }
  .kind { display: grid; color: #fff; filter: drop-shadow(0 1px 3px rgb(0 0 0 / .5)); } .kind :global(svg) { width: 16px; height: 16px; }
</style>
