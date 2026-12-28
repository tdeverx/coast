<!-- Concept piece, not in the kit: the steps something takes, on one line down. The line is filled as far as it is. -->
<script lang="ts">
  import { Icon, Text, type IconName } from '../../../coastal';
  import { useMotion } from '../../../coastal/materials/linked.svelte';
  let { steps, at }: { steps: { name: string; line?: string; icon: IconName }[]; /** How far, in steps: 2.5 is halfway from the third to the fourth. */ at: number } = $props();
  const { follow } = useMotion();
</script>

<ol {@attach follow('--at', () => at, 'push', '')}>
  {#each steps as { name, line, icon }, i (name)}
    <li style:--i={i} data-now={Math.floor(at) === i ? '' : undefined} aria-current={Math.floor(at) === i ? 'step' : undefined}>
      <span class="dot"><Icon name={icon} /></span>
      <span class="words"><Text role={Math.floor(at) === i ? 'title' : 'body'} quiet={at < i}>{name}</Text>{#if line}<Text quiet>{line}</Text>{/if}</span>
    </li>
  {/each}
</ol>

<style>
  ol { --at: 0; list-style: none; margin: 0; padding: 0; }
  li { --full: clamp(0, var(--at) - var(--i), 1); --here: clamp(0, (var(--at) - var(--i)) * 20 + 1, 1); position: relative; display: flex; gap: var(--space-gap); min-height: calc(2 * var(--size-control)); }
  li:last-child { min-height: 0; }
  li:not(:last-child)::before { content: ''; position: absolute; left: calc(var(--size-control) / 2 - var(--space-tight) / 2); top: calc(var(--size-control) + var(--space-tight)); bottom: var(--space-tight); width: var(--space-tight); border-radius: var(--radius-round); background: linear-gradient(var(--ink), var(--ink)) no-repeat top / 100% calc(var(--full) * 100%), var(--fill-quiet); }
  .dot { flex: none; display: grid; place-items: center; width: var(--size-control); height: var(--size-control); border-radius: 50%; background: color-mix(in srgb, var(--ink) calc(8% + var(--here) * 92%), transparent); color: color-mix(in srgb, var(--canvas) calc(var(--here) * 100%), var(--ink)); }
  .words { display: grid; align-content: start; gap: var(--space-tight); padding-top: calc(var(--size-control) / 2 - 0.7em); }
</style>
