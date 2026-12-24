<script lang="ts">
  import Material from '../../../../src/lib/ui/materials/liquid-glass/Material.svelte';
  import MaterialScene from '../../../../src/lib/ui/materials/liquid-glass/MaterialScene.svelte';
  import GlassGroup from '../../../../src/lib/ui/materials/liquid-glass/GlassGroup.svelte';
  import GlassMorph from '../../../../src/lib/ui/materials/liquid-glass/GlassMorph.svelte';
  import GlassCallout from '../../../../src/lib/ui/materials/liquid-glass/overlays/GlassCallout.svelte';
  import GlassHighlight from '../../../../src/lib/ui/materials/liquid-glass/GlassHighlight.svelte';

  const params = new URLSearchParams(location.search);
  const site = params.get('stage') === 'site';
  const kind = params.get('case') ?? 'surface';
  const appearance = params.get('appearance') === 'light' ? 'light' : 'dark';
  const material = params.get('material') === 'clear' ? 'clear' : 'regular';
  const radius = params.get('radius') === 'capsule' ? 'capsule' : params.get('radius') === '12' ? 12 : 28;
  let fill = $state<HTMLDivElement>();
  let target = $state<HTMLElement | null>(null);
  let expanded = $state(true);
  let anchor = $state<HTMLButtonElement>();
</script>

{#snippet specimens()}
    {#if !site}<div class="stripe" aria-hidden="true"></div>{/if}
    {#if kind === 'surface'}
      <div class="fill" bind:this={fill}><Material class="lens" dragWithin={fill} {radius} smoothing={params.get('corners') === 'circular' ? 0 : 1} floating={params.get('floating') === 'on'} /></div>
    {:else if kind === 'materials'}
      <div class="finish">
        <Material material="regular" radius={32} />
        <Material material="clear" radius={32} />
      </div>
    {:else if kind === 'group'}
      <GlassGroup class="members" spacing={8} tint="#56a8c930" options={{ specular: false }}>
        <Material class="piece" radius="capsule">Alpha</Material>
        <Material class="piece" radius="capsule">Beta</Material>
        <Material class="piece" radius="capsule">Gamma</Material>
      </GlassGroup>
    {:else if kind === 'morph'}
      {#snippet anchor()}
        <Material class="piece" radius="capsule"><button type="button" aria-expanded={expanded} onclick={() => expanded = !expanded}>Tools</button></Material>
      {/snippet}
      {#snippet first()}<Material class="piece" radius="capsule">Alpha</Material>{/snippet}
      {#snippet second()}<Material class="piece" radius="capsule">Beta</Material>{/snippet}
      <GlassMorph {expanded} pieces={[anchor, first, second]} orientation={params.get('axis') === 'vertical' ? 'vertical' : 'horizontal'} />
    {:else if kind === 'callout'}
      <button class={'anchor ' + (params.get('side') ?? 'top')} bind:this={anchor}>Anchor</button>
      <GlassCallout class="callout" pointAt={anchor} tint="#56a8c930">Fused callout</GlassCallout>
    {:else if kind === 'highlight'}
      <Material class="highlight" radius={22}>
        {#each ['Alpha','Beta','Gamma'] as label (label)}
          <button onpointerenter={(e) => target = e.currentTarget} onpointerleave={() => target = null}>{label}</button>
        {/each}
        <GlassHighlight {target} tint="#ffffff20" />
      </Material>
    {/if}
{/snippet}

<MaterialScene {appearance} {material} adaptive={site} backdrop={site ? undefined : '#182130'} class={site ? 'fixture' : undefined}>
  {#if site}<div class="fill">{@render specimens()}</div>
  {:else}<div class="fixture">{@render specimens()}</div>{/if}
</MaterialScene>
