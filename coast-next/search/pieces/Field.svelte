<!--
  The one line of the bar. The magnifying glass never moves. What stands beside it comes in and out of focus, like everything that changes inside glass:
  at rest the page you are on with the place it is in under it, open what you type and what you picked on the way.
  Both start in the column the names of the cells below start in.
-->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import Surface from '../../../coastal/elements/Surface.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import Swap from '../../../coastal/materials/Swap.svelte';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  import { useBar } from '../brain/bar.svelte';
  const bar = useBar(), { focus } = useMotion();
  const said = $derived({ name: bar.said || bar.here.name, place: bar.here.world.name });
</script>

<div class="field">
  <Icon name="search" />
  <div class="words">
    <div class="where" class:away={bar.open} {@attach focus(() => !bar.open)}>
      <Swap id="{said.name}, {said.place}" what={said} fit>{#snippet children({ name, place })}<div class="name"><span role="status"><Text>{name}</Text></span><Text role="small" quiet>{place}</Text></div>{/snippet}</Swap>
    </div>
    <div class="type" class:away={!bar.open} inert={!bar.open} {@attach focus(() => bar.open)}>
      {#each bar.path as step (step.id)}<span class="step"><Surface shape="round" fit label="Back from {step.name}" onclick={() => { bar.back(); bar.input?.focus(); }}><Text>{step.name}</Text></Surface></span>{/each}
      <input bind:this={bar.input} value={bar.query} placeholder={bar.path.length ? '' : 'Search'} aria-label="Search and go" autocomplete="off" spellcheck="false" enterkeyhint="go"
        role="combobox" aria-expanded={bar.open} aria-controls="bar-list" aria-activedescendant={bar.current && `bar-${bar.current.id}`}
        oninput={(event) => bar.type(event.currentTarget.value)} onkeydown={bar.keydown} />
      <button class="end" type="button" aria-label={bar.query ? 'Clear' : 'Close'} onclick={() => { if (bar.query) { bar.type(''); bar.input?.focus(); } else bar.hide(); }}><Icon name="close" /></button>
    </div>
  </div>
</div>

<style>
  .field { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; height: var(--size-control); padding-inline: var(--space-gap); }
  .words { position: relative; display: grid; flex: 1; align-items: center; min-width: 0; height: 100%; }
  .where, .type { opacity: 0; visibility: hidden; }
  .name { max-width: calc(100vw - 2 * var(--reach-blur)); }
  .name :global(.text) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .type { display: flex; align-items: center; gap: var(--space-nest); min-width: 0; height: 100%; }
  /* The one that is not there takes no room. */
  .away { position: absolute; left: 0; }
  .type.away { inset: 0; }
  input { flex: 1; min-width: 0; height: 100%; padding: 0; border: 0; background: none; color: inherit; font: var(--text-body); outline: none; }
  input::placeholder { color: var(--muted); opacity: 1; }
  .step { flex: none; --outer-height: calc(var(--size-control) - 2 * var(--space-tight)); }
  /* As big as anything you press, with its icon as far from the edge as the magnifying glass. */
  .end { display: grid; place-items: center; flex: none; width: var(--size-control); height: var(--size-control); margin-right: calc((var(--size-icon) - var(--size-control)) / 2); padding: 0; border: 0; background: none; color: var(--muted); cursor: pointer; }
  .end:hover { color: inherit; }
</style>
