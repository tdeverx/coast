<!-- Everyone or every picture there is to choose from, in one bar of glass. -->
<script lang="ts">
  import { Avatar, Icon, Segmented, Stack } from '../../coastal';
  import type { Arrival } from './arrival.svelte';
  let { arrival }: { arrival: Arrival } = $props();
</script>

<Stack center><Segmented large label={arrival.step === 'picture' ? 'Pictures' : 'Who'} options={arrival.faces.map(({ id, name }) => ({ value: id, label: name }))} bind:value={() => arrival.person.id, arrival.look}>{#snippet item({ value, label })}{@const one = arrival.faces.find(({ id }) => id === value)}{#if one?.icon}<Icon name={one.icon} size="large" />{:else}<Avatar name={label} art={one?.face} />{/if}{/snippet}</Segmented></Stack>
