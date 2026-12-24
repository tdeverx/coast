<!-- Sign out and Manage profiles, where the picker has them today. -->
<script lang="ts">
  import Button from '../../../components/Button.svelte'; import { useArrival } from '../arrival.svelte'; const a = useArrival();
</script>
{#if a.step === 'who' && !a.landing && !a.managing}<div class="corners">{#if a.picked}<Button actionSize="regular" iconShape="circle" contentSpec={{ icon: 'arrowLeft', label: 'Everyone' }} onclick={() => a.pick(null)} />{:else}<Button actionSize="regular" contentSpec={{ text: 'Sign out', icon: 'logout' }} onclick={() => a.start('back')} /><Button actionSize="regular" contentSpec={{ text: 'Manage profiles' }} onclick={() => a.managing = true} />{/if}</div>{/if}
<style>.corners { position: absolute; z-index: 5; top: 24px; inset-inline: var(--page); display: flex; justify-content: space-between; pointer-events: none; } .corners > :global(*) { pointer-events: auto; width: auto; } @media (max-width: 767px) { .corners { top: 16px; } }</style>
