<script lang="ts">
  import type { Snippet } from 'svelte';
  let { id, expanded, liveBackdrop = false, children }: { id:string; expanded:boolean; liveBackdrop?:boolean; children:Snippet } = $props();
</script>
<div {id} class="service-details" class:expanded class:live-backdrop={liveBackdrop} inert={!expanded}>
  <div class="details-clip"><div class="details-content">{@render children()}</div></div>
</div>
<style>
  .service-details {
    display: grid; grid-template-rows: 0fr; opacity: 0;
    transition: grid-template-rows var(--motion) var(--ease), opacity var(--fast) ease;
  }
  .service-details.expanded { grid-template-rows: 1fr; opacity: 1; }
  .service-details.live-backdrop { opacity: 1; transition-property: grid-template-rows; }
  :global(.menu-content) > .service-details {
    --service-disclosure-gap: var(--menu-inset);
    margin-block-start: 0;
  }
  .details-clip { min-height: 0; overflow: visible clip; }
  .details-content {
    display: grid;
    gap: var(--service-disclosure-gap, var(--auth-gap));
    padding-top: var(--service-disclosure-gap, var(--auth-action-gap));
  }
  @media (prefers-reduced-motion: reduce) { .service-details { transition: none; } }
</style>
