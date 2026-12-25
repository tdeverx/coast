<!-- A party you have said yes to. The same card as the one you are in, only as high as what is in it. -->
<script lang="ts">
  import Button from '../../components/Button.svelte'; import { useNav } from '../sidebar/system/hub.svelte'; import { titles } from '../shared/data'; import Tall from './Tall.svelte'; import { planned, useParty } from './party.svelte';
  const party = useParty(), nav = useNav();
</script>
<Tall film={planned.title} who={planned.people} label={`${titles[planned.title].name}, ${planned.when}. You are going`} onclick={e => nav.go({ kind: 'title', id: planned.title }, e)}>
  {#snippet line()}{planned.when}{/snippet}
  <span class="no"><Button actionSize="badge" intent="destructive" contentSpec={{ text: 'Can’t go' }} onclick={() => party.going = false} /></span>
</Tall>
<style>
  .no { --button-persistent-fill: color-mix(in srgb, var(--danger) 28%, transparent); }
</style>
