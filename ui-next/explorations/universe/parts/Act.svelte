<script lang="ts">
  import Button from '../../../components/Button.svelte'; import { useVerse, type Title } from '../verse.svelte'; let { t }: { t: Title } = $props(); const v = useVerse(), state = $derived(v.state(t)), on = $derived(v.asked.has(t.id));
</script>
{#if state === 'seen'}<Button actionSize="small" iconShape="circle" finish="clear" contentSpec={{ icon: 'check', label: `${t.name}, seen. Mark as unseen` }} onclick={() => v.toggle(t)} />{:else}<Button actionSize="small" iconShape="circle" active={on} activeMode="action" activeIcon="check" contentSpec={{ icon: state === 'soon' ? 'bell' : state === 'away' ? 'request' : 'play', label: `${v.verb(t).text}, ${t.name}` }} onclick={() => v.play(t)} />{/if}
