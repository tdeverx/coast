<script lang="ts">
  import { defaultCanvas, type CanvasAppearance } from './pattern';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { onDestroy, tick } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { providePreviewClient } from '#lib/ui/client-context.js';
  import { fixtureFetch } from './demo/fixtures';
  import { referenceEntries, referenceSections, oldCategories, allReferenceSections, referenceSection, resolveReference } from './catalog';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import Foundations from './Foundations.svelte';
  import ReferenceCanvas from './ReferenceCanvas.svelte';
  import Workspace from './Workspace.svelte';
  import NotificationToasts from '#lib/ui/components/NotificationToasts.svelte';
  import Browser from './Browser.svelte';
  import { approvalStatus } from './reference';
  import usage from './usage.json';
  const glassOptions = [
    {value: 'glass', label: 'Glass', uses: Object.values(usage.materials).reduce((sum, uses) => sum + uses, 0)},
    {value: 'liquid-lens', label: 'Liquid lens', detail: 'Experimental', uses: 0}
  ];
  const material = $derived(page.url.searchParams.get('material') === 'liquid-lens' ? 'liquid-lens' : 'glass');
  import { provideReferenceHandoff } from './handoff';
  let host = $state<HTMLElement>();
  const handoff = provideReferenceHandoff(() => host);
  import { provideCanvas, type CanvasSettings, type WorkspaceParts } from './workspace';
  let panel = $state('browse');
  let materialRadius = $state(100);
  let materialSearch = $state('');
  const client=providePreviewClient(fixtureFetch);
  const canvasSettings = $state<CanvasSettings>({appearance: {...defaultCanvas}, revision: 0});
  provideCanvas(canvasSettings);
  function painted(surface: HTMLCanvasElement) {
    canvasSettings.surface = surface;
    canvasSettings.revision++;
  }
  function updateCanvas(values: Partial<CanvasAppearance>) { Object.assign(canvasSettings.appearance, values); }
  onDestroy(() => { selectionVersion++; handoff.destroy(); });
  const requestedState = $derived(page.url.searchParams.get('scenario'));
  const selection = $derived(resolveReference(page.url.searchParams.get('component'), requestedState));
  const section = $derived(referenceSection(page.url.searchParams.get('section'), selection?.entry.id));
  const initialScenario = $derived(selection && (requestedState || selection.entry.id !== page.url.searchParams.get('component')) ? selection.state.id : null);
  const options = $derived(referenceEntries.filter(entry => entry.section === section)
    .map(entry => ({value:entry.id, label:entry.title, uses:entry.uses,
      detail:section.endsWith('-old') ? entry.reviewAreas.join(' · ') : ''}))
    .sort((a, b) => Number(!!b.detail) - Number(!!a.detail) || a.label.localeCompare(b.label, 'en')));
  const name = $derived(options.find(option=>option.value===selection?.entry.id)?.value ?? options[0]?.value);
  let liquidEditor: Promise<typeof import('./materials/LiquidLens.svelte')> | undefined;
  const loadLiquid = () => liquidEditor ??= import('./materials/LiquidLens.svelte').catch(cause => { liquidEditor = undefined; throw cause; });
  let awardsEditor: Promise<typeof import('./awards/Awards.svelte')> | undefined;
  const loadAwards = () => awardsEditor ??= import('./awards/Awards.svelte').catch(cause => {
    awardsEditor = undefined;
    client.feedback.failure('The awards preview could not load. Select it to retry.');
    throw cause;
  });
  let chartGallery: Promise<typeof import('./charts/ChartGallery.svelte')> | undefined;
  let materialEditor: Promise<typeof import('#lib/ui/materials/MaterialTweaker.svelte')> | undefined;
  let menusPreview: Promise<typeof import('./MenusPreview.svelte')> | undefined;
  let componentEditor: Promise<typeof import('./ComponentPlayground.svelte')> | undefined;
  const loadCharts = () => chartGallery ??= import('./charts/ChartGallery.svelte').catch(cause=>{chartGallery=undefined;client.feedback.failure('The chart editor could not load. Reload to retry.');throw cause;});
  const loadMaterials = () => materialEditor ??= import('#lib/ui/materials/MaterialTweaker.svelte').catch(cause=>{materialEditor=undefined;client.feedback.failure('The material editor could not load. Reload to retry.');throw cause;});
  const loadMenus = () => menusPreview ??= import('./MenusPreview.svelte').catch(cause=>{menusPreview=undefined;client.feedback.failure('The menu preview could not load. Reload to retry.');throw cause;});
  const loadComponents = () => componentEditor ??= import('./ComponentPlayground.svelte').catch(cause=>{componentEditor=undefined;client.feedback.failure('The component editor could not load. Reload to retry.');throw cause;});
  let selectionVersion = 0;
  async function update(values:Record<string,string|null>) {
    const version = ++selectionVersion;
    const from = page.url.href;
    const activeRow = document.activeElement?.closest('.item-list button');
    const url = new URL(page.url.href);
    url.searchParams.set('section', section);
    for (const [key,value] of Object.entries(values)) {if(value===null)url.searchParams.delete(key);else url.searchParams.set(key,value);}
    if (url.href === from) return;
    const target = url.searchParams.get('section');
    try {
      if (target === 'materials') await (url.searchParams.get('material') === 'liquid-lens' ? loadLiquid() : loadMaterials());
      else if (target === 'awards') await loadAwards();
      else if (target === 'charts') await loadCharts();
      else if (target === 'menus') await loadMenus();
      else if (referenceEntries.some(entry => entry.section === target)) await loadComponents();
    } catch {
      if (target === 'materials' && url.searchParams.get('material') === 'liquid-lens')
        client.feedback.failure('The liquid lens preview could not load. Select it to retry.');
      return;
    }
    if (version !== selectionVersion || page.url.href !== from) return;
    const commit = async () => {
      if (version === selectionVersion && page.url.href === from) await goto(url, {reset: false, replace: true});
    };
    if (target !== section) await handoff.run('section', commit);
    else if (['component', 'menu', 'material', 'award'].some(key => url.searchParams.get(key) !== page.url.searchParams.get(key))) {
      await handoff.run('item', commit);
    }
    else await commit();
    await tick();
    if (version === selectionVersion && activeRow && !activeRow.isConnected && document.activeElement === document.body) {
      document.querySelector<HTMLButtonElement>('.item-list button[aria-pressed="true"]')?.focus({preventScroll: true});
    }

  }
  const sectionLabel = $derived(allReferenceSections.find(item => item.value === section)!.label);
  function changeSection(value: string) { update({section: value, award: null, component: null, scenario: null, menu: null, material: null, variant: null, context: null, medium: null, chart: null, dataset: null}); }
</script>

<svelte:head><title>UI reference · Coast</title></svelte:head>
<div bind:this={host} class="playground-page" style:--material-preview-radius={materialRadius + 'px'} data-select-viewport data-background="pattern">
  <ReferenceCanvas appearance={canvasSettings.appearance} onpaint={painted} />
  <header class="reference-header">
    <AuthSurface anchor><Button href="/settings/admin" size="segment" icon="arrowLeft" label="Back to settings" /></AuthSurface>
    <div class="collection-picker">
      <AuthSurface>
        <Button menu label={`UI reference · ${sectionLabel}`} triggerClass="menu-row current" align="start">
          {#snippet trigger()}
            <span class="field-label">UI reference</span>
            <span class="field-value menu-row-note">{sectionLabel}</span>
            <span class="chevron"><Icon name="right" size={16} /></span>
          {/snippet}
          {#each referenceSections as item}
            <Button item text={item.label} selection="radio" checked={section===item.value} onclick={()=>changeSection(item.value)} />
          {/each}
          <Button menu label="Old">
            {#each oldCategories as item}
              <Button item text={item.label} selection="radio" checked={section===item.value} onclick={()=>changeSection(item.value)} />
            {/each}
          </Button>
        </Button>
      </AuthSurface>
    </div>
  </header>
  <h1 class="sr-only">UI reference</h1>
  {#if section === 'materials'}
    {#if material === 'liquid-lens'}
      {#await loadLiquid()}<p class="quiet" role="status">Loading liquid lens…</p>
      {:then experiment}<experiment.default bind:radius={materialRadius} layout={workspace} picker={materialPicker} />
      {:catch}<p role="alert">The liquid lens preview could not load.</p>{/await}
    {:else}
    {#await loadMaterials()}<p class="quiet" role="status">Loading material editor…</p>
    {:then editor}<editor.default bind:radius={materialRadius} layout={workspace} picker={materialPicker} approval={approvalStatus('glass')} />
    {:catch}<!-- Failure is delivered by the scoped toast. -->{/await}
    {/if}
  {:else if section === 'awards'}
    {#await loadAwards()}<p class="quiet" role="status">Loading awards…</p>
    {:then editor}<editor.default layout={workspace} award={page.url.searchParams.get('award')} select={(award:string)=>update({award})} />
    {:catch}<p role="alert">The awards preview could not load.</p>{/await}
  {:else if section === 'charts'}
    {#await loadCharts()}<p class="quiet" role="status">Loading charts…</p>
    {:then gallery}<gallery.default layout={workspace} />
    {:catch}<!-- Failure is delivered by the scoped toast. -->{/await}
  {:else if section === 'menus'}
    {#await loadMenus()}<p class="quiet" role="status">Loading menus…</p>
    {:then gallery}<gallery.default menu={page.url.searchParams.get('menu')} variant={page.url.searchParams.get('variant')}
      select={(menu, variant) => update({ menu, variant })} layout={workspace} />
    {:catch}<!-- Failure is delivered by the scoped toast. -->{/await}
  {:else if section === 'typography' || section === 'colors'}
    {#key section}<Foundations {section} layout={workspace} />{/key}
  {:else if !name}
    <div class="empty-section">
      {#if section.endsWith('-old')}
        {@const category = section.slice(0,-4)}
        <EmptyState icon="check" title="Review complete" description={'All ' + category + ' have been approved.'}>
          <Button onclick={()=>changeSection(category)}>Browse {category}</Button>
        </EmptyState>
      {:else}
        <EmptyState icon="list" title={'No approved ' + section + ' yet'} description={`Open Old in the UI reference menu to review ${section}.`} />
      {/if}
    </div>
  {:else}
    {#await loadComponents()}<p class="quiet" role="status">Loading component editor…</p>
    {:then editor}{#key section}<editor.default {name} {options} {initialScenario} change={value=>update({component:value,scenario:null})} onscenario={value=>update({component:name,scenario:value})} layout={workspace} />{/key}
    {:catch}<!-- Failure is delivered by the scoped toast. -->{/await}
  {/if}
</div>
<NotificationToasts notifications={[]} />

{#snippet workspace(parts:WorkspaceParts)}
  <Workspace {...parts} bind:panel appearance={canvasSettings.appearance} {updateCanvas}>
    {#snippet categories()}<h2>{sectionLabel}</h2>{/snippet}
  </Workspace>
{/snippet}

{#snippet materialPicker({heading}:{heading:import('svelte').Snippet})}
  <Browser bind:search={materialSearch} title="Browse materials" {heading} options={glassOptions} value={material} change={value=>update({material:value})}>
    {#snippet thumbnail()}<span class="material-thumbnail"><span></span></span>{/snippet}
  </Browser>
{/snippet}

<style>
  .playground-page {
    --preview-inset:var(--gutter);
    --preview-gap:var(--auth-gap);
    --editor-auth-width:var(--auth-width);
    --editor-auth-gap:var(--auth-gap);
    --editor-action-gap:var(--auth-action-gap);
    --preview-control-gap:8px;
    --editor-menu-radius:var(--glass-surface-radius);
    --editor-menu-row-gap:round(nearest, 2px, var(--menu-device-pixel, 1px));
    --editor-menu-frame:calc(var(--editor-menu-row-gap) + round(nearest, 1px, var(--menu-device-pixel, 1px)));
    --editor-row-height:max(var(--control-height), calc(var(--leading-menu) + 2 * round(nearest, 10px, var(--menu-device-pixel, 1px))));
    --editor-row-highlight:var(--control-hover-fill);
    --editor-row-text-gap:var(--row-text-gap);
    background:var(--canvas);
    position:relative; isolation:isolate; display:grid; grid-template-rows:auto minmax(0,1fr);
    gap:var(--auth-gap); height:100dvh; padding:max(16px, env(safe-area-inset-top)) var(--gutter) max(14px, env(safe-area-inset-bottom));
  }
  /* Capture just the changing regions. The page canvas, picker and footer stay live. */
  :global(:root:has(.playground-page[data-handoff])) {view-transition-name:none;}
  .playground-page:global([data-handoff]) :global(.canvas-column), .playground-page:global([data-handoff]) .empty-section {
    view-transition-name:reference-specimen;
  }
  .playground-page:global([data-handoff=section]) :global(.editor-options-viewport) {view-transition-name:reference-inspector;}
  :global(:root:has(.playground-page[data-handoff])::view-transition) {pointer-events:none;}
  :global(::view-transition-group(reference-specimen)), :global(::view-transition-group(reference-inspector)) {
    animation-duration:200ms;
  }
  :global(::view-transition-old(reference-specimen)), :global(::view-transition-old(reference-inspector)) {
    animation:reference-leave 90ms ease-out both;
  }
  :global(::view-transition-new(reference-specimen)), :global(::view-transition-new(reference-inspector)) {
    animation:reference-enter 155ms var(--ease) 45ms both;
  }
  @keyframes -global-reference-leave {to {opacity:0;transform:translateY(-8px);}}
  @keyframes -global-reference-enter {from {opacity:0;transform:translateY(10px);}}
  .empty-section {display:grid;place-items:center;}
  .reference-header {display:grid;grid-template-columns:minmax(72px,1fr) minmax(0,var(--auth-width)) minmax(72px,1fr);align-items:center;gap:var(--auth-action-gap);z-index:2;}
  .collection-picker {min-width:0;}
  .collection-picker :global(.current) {width:100%;min-height:var(--editor-row-height);}
  .field-label {flex:1;min-width:0;}
  .field-value {max-width:50%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .chevron {display:inline-flex;flex:none;}
  .collection-picker :global(.current[aria-expanded=true] .chevron) {transform:rotate(90deg);}
  @media(max-width:600px) {.reference-header {grid-template-columns:minmax(68px,1fr) minmax(0,var(--auth-width)) minmax(68px,1fr);}}
  @media(max-width:400px) {
    .collection-picker :global(.current) {display:grid;grid-template:repeat(2,minmax(0,1fr)) / minmax(0,1fr) auto;row-gap:0;padding-block:var(--segment-inset);}
    .collection-picker :global(.current .field-label),.collection-picker :global(.current .field-value) {max-inline-size:none;line-height:var(--leading-tight);white-space:nowrap;margin:0;}
    .collection-picker :global(.current .chevron) {grid-area:1 / 2 / 3;}
  }
  .playground-page :global(.material-specimen) {
    position:absolute; width:min(324px, 82cqw, 85cqh); aspect-ratio:324 / 152; box-sizing:border-box; border-radius:var(--material-preview-radius);
  }
  .playground-page :global(.material-board) {position:relative; width:100%; height:100%; container-type:size;}
  .playground-page :global(.material-specimen.draggable) {cursor:grab;touch-action:none;user-select:none;}
  .playground-page :global(.material-specimen:focus) {z-index:1;}
  .playground-page :global(.material-specimen.draggable:active) {cursor:grabbing;}
  .material-thumbnail {width:100%;height:40px;border-radius:8px;display:grid;place-items:center;}
  .material-thumbnail span {width:50px;height:24px;border:1px solid color-mix(in srgb,var(--white) 35%,transparent);border-radius:8px;background:color-mix(in srgb,var(--white) 20%,transparent);}
</style>
