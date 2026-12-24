<!-- The one line of the bar: the page you are on at rest with the place it is in under it, what you type when open, and what you picked on the way. -->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import { useBar } from '../brain/bar.svelte';
  let { bare = false }: {
    /** Only the icon and the text, for a drop that is closed by something else. */
    bare?: boolean;
  } = $props();
  const bar = useBar();
</script>

<div class="field">
  <Icon name="search" />
  {#if bar.open}
    {#each bar.path as step (step.id)}<button class="step" type="button" aria-label="Back from {step.name}" onclick={() => { bar.back(); bar.input?.focus(); }}>{step.name}</button>{/each}
    <input bind:this={bar.input} value={bar.query} placeholder={bar.path.length ? '' : 'Search'} aria-label="Search and go" autocomplete="off" spellcheck="false" enterkeyhint="go"
      role="combobox" aria-expanded="true" aria-controls="bar-list" aria-activedescendant={bar.current && `bar-${bar.current.id}`}
      oninput={(event) => bar.type(event.currentTarget.value)} onkeydown={bar.keydown} />
    {#if !bare}<button class="end" type="button" aria-label={bar.query ? 'Clear' : 'Close'} onclick={() => { if (bar.query) { bar.type(''); bar.input?.focus(); } else bar.hide(); }}><Icon name="close" /></button>{/if}
  {:else}
    <span class="where"><span role="status">{bar.said || bar.here.name}</span><small>{bar.here.world.name}</small></span>
  {/if}
</div>

<style>
  .field { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; height: var(--size-control); padding-inline: var(--space-gap); font: var(--text-body); }
  .where { display: grid; min-width: 0; padding-right: var(--space-nest); }
  .where > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  small { color: var(--muted); font: var(--text-small); }
  input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; outline: none; }
  input::placeholder { color: var(--muted); opacity: 1; }
  .step { flex: none; height: calc(var(--size-control) - 2 * var(--space-nest)); padding: 0 var(--space-gap); border: 0; border-radius: var(--radius-round); background: var(--fill-hover); color: var(--ink); font: inherit; cursor: pointer; }
  .step:first-of-type { margin-left: 0; }
  .end { display: grid; place-items: center; flex: none; width: var(--size-control); height: var(--size-control); margin-right: calc(-1 * var(--space-gap)); padding: 0; border: 0; background: none; color: var(--muted); cursor: pointer; }
  .end:hover { color: var(--ink); }
</style>
