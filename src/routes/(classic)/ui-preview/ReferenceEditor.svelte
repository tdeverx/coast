<script lang="ts">
  import { defaultCanvas, type CanvasAppearance } from './pattern';
  import { dockPreview } from '#lib/settings/dock-preview.js';
  import { settingsPageSlide } from '#lib/settings/page-motion.js';
  import { onDestroy, tick } from 'svelte';
  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import Button from '#lib/ui/components/Button.svelte';
  import Icon from '#lib/ui/components/Icon.svelte';
  import { providePreviewClient } from '#lib/ui/client-context.js';
  import { referenceEntries, referenceSections, oldCategories, allReferenceSections, referenceSection, resolveReference } from './catalog';
  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import Foundations from './Foundations.svelte';
  import ReferenceCanvas from './ReferenceCanvas.svelte';
  import Workspace from './Workspace.svelte';
  import NotificationToasts from '#lib/ui/components/NotificationToasts.svelte';
  import Browser from './Browser.svelte';
  import { approvalStatus } from './reference';
  import usage from './usage.json';
  import { provideReferenceHandoff } from './handoff';
  import { provideCanvas, type CanvasSettings, type WorkspaceParts } from './workspace';

  let { url, previewDock, backHref, onback, navigate }: {
    url: URL; previewDock?: HTMLDivElement; backHref: string; onback: (event: MouseEvent) => void;
    navigate: (href: string, options: {replace: boolean}) => void | Promise<void>;
  } = $props();
  const glassOptions = [
    {value: 'glass', label: 'Glass', uses: Object.values(usage.materials).reduce((sum, uses) => sum + uses, 0)},
    {value: 'liquid-lens', label: 'Liquid lens', detail: 'Experimental', uses: 0}
  ];
  const material = $derived(url.searchParams.get('material') === 'liquid-lens' ? 'liquid-lens' : 'glass');
  let host = $state<HTMLElement>();
  let specimenDock = $state<HTMLDivElement>();
  const handoff = provideReferenceHandoff(() => specimenDock, () => host);
  let panel = $state('browse');
  let materialRadius = $state(100);
  let materialSearch = $state('');
  const client = providePreviewClient(async (input, init) => {
    const { fixtureFetch } = await import('./demo/fixtures');
    return fixtureFetch(input, init);
  });
  const canvasSettings = $state<CanvasSettings>({appearance: {...defaultCanvas}, revision: 0});
  provideCanvas(canvasSettings);
  function keepSpecimenLinkLocal(event: MouseEvent) {
    const link = event.composedPath().find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement);
    if (link && !link.hasAttribute('data-preview-navigation')) event.preventDefault();
  }

  function painted(surface: HTMLCanvasElement) {
    canvasSettings.surface = surface;
    canvasSettings.revision++;
  }
  function updateCanvas(values: Partial<CanvasAppearance>) { Object.assign(canvasSettings.appearance, values); }
  onDestroy(() => { selectionVersion++; handoff.destroy(); });
  const requestedState = $derived(url.searchParams.get('scenario'));
  const selection = $derived(resolveReference(url.searchParams.get('component'), requestedState));
  const section = $derived(referenceSection(url.searchParams.get('section'), selection?.entry.id));
  const initialScenario = $derived(selection && (requestedState || selection.entry.id !== url.searchParams.get('component')) ? selection.state.id : null);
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
    const from = url.href;
    const activeRow = host?.contains(document.activeElement) && document.activeElement?.closest('.item-list button');
    const next = new URL(from);
    next.searchParams.set('section', section);
    for (const [key,value] of Object.entries(values)) {if(value===null)next.searchParams.delete(key);else next.searchParams.set(key,value);}
    if (next.href === from) return;
    const target = next.searchParams.get('section');
    try {
      if (target === 'materials') await (next.searchParams.get('material') === 'liquid-lens' ? loadLiquid() : loadMaterials());
      else if (target === 'awards') await loadAwards();
      else if (target === 'charts') await loadCharts();
      else if (target === 'menus') await loadMenus();
      else if (referenceEntries.some(entry => entry.section === target)) await loadComponents();
    } catch {
      if (target === 'materials' && next.searchParams.get('material') === 'liquid-lens')
        client.feedback.failure('The liquid lens preview could not load. Select it to retry.');
      return;
    }
    if (version !== selectionVersion || url.href !== from) return;
    const commit = async () => {
      if (version === selectionVersion && url.href === from) await navigate(next.pathname + next.search, {replace: true});
    };
    if (target !== section) await handoff.run('section', commit);
    else if (['component', 'menu', 'material', 'award'].some(key => next.searchParams.get(key) !== url.searchParams.get(key))) {
      await handoff.run('item', commit);
    }
    else await commit();
    await tick();
    if (version === selectionVersion && activeRow && !activeRow.isConnected && document.activeElement === document.body) {
      host?.querySelector<HTMLButtonElement>('.item-list button[aria-pressed="true"]')?.focus({preventScroll: true});
    }

  }
  const sectionLabel = $derived(allReferenceSections.find(item => item.value === section)!.label);
  function changeSection(value: string) { update({section: value, award: null, component: null, scenario: null, menu: null, material: null, variant: null, context: null, medium: null, chart: null, dataset: null}); }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events,a11y_no_static_element_interactions (Fixture links can be activated by keyboard and pointer.) -->
<div class="reference-stage" bind:this={specimenDock} use:dockPreview={previewDock} data-background="pattern"
  style:--material-preview-radius={materialRadius + 'px'} onclickcapture={keepSpecimenLinkLocal}
  onauxclickcapture={keepSpecimenLinkLocal} onsubmitcapture={event => event.preventDefault()}>
  <ReferenceCanvas appearance={canvasSettings.appearance} onpaint={painted} />
</div>
<div bind:this={host} class="reference-editor settings-frame settings-aligned" data-select-viewport in:settingsPageSlide={1}>
  <header class="reference-header settings-page-controls settings-row-column">
    <div class="settings-leading-action" data-detail-back>
      <AuthSurface anchor><Button href={backHref} onclick={onback} size="segment" class="settings-chrome-button" icon="arrowLeft" label="Back to developer tools" /></AuthSurface>
    </div>
    <div class="collection-picker">
      <AuthSurface>
        <Button menu label={`UI reference · ${sectionLabel}`} triggerClass="menu-row settings-display-row current" align="start">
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
    {:then editor}<editor.default layout={workspace} award={url.searchParams.get('award')} select={(award:string)=>update({award})} />
    {:catch}<p role="alert">The awards preview could not load.</p>{/await}
  {:else if section === 'charts'}
    {#await loadCharts()}<p class="quiet" role="status">Loading charts…</p>
    {:then gallery}<gallery.default layout={workspace} {url} onchange={update} />
    {:catch}<!-- Failure is delivered by the scoped toast. -->{/await}
  {:else if section === 'menus'}
    {#await loadMenus()}<p class="quiet" role="status">Loading menus…</p>
    {:then gallery}<gallery.default menu={url.searchParams.get('menu')} variant={url.searchParams.get('variant')}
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
  <Workspace {...parts} dock={specimenDock} bind:panel appearance={canvasSettings.appearance} {updateCanvas}>
    {#snippet categories()}<h2>{sectionLabel}</h2>{/snippet}
  </Workspace>
{/snippet}

{#snippet materialPicker({heading}:{heading:import('svelte').Snippet})}
  <Browser bind:search={materialSearch} title="Browse materials" {heading} options={glassOptions} value={material} change={value=>update({material:value})}>
    {#snippet thumbnail()}<span class="material-thumbnail"><span></span></span>{/snippet}
  </Browser>
{/snippet}

<style>
  .reference-editor, .reference-stage {
    --preview-inset: var(--gutter);
    --preview-gap: var(--auth-gap);
    --preview-control-gap: 8px;
    --editor-auth-width: var(--auth-width);
    --editor-auth-gap: var(--auth-gap);
    --editor-action-gap: var(--auth-action-gap);
  }
  .reference-editor {
    display: grid;
    grid-template-rows: auto minmax(0,1fr);
    gap: var(--auth-gap);
    inline-size: min(100%,var(--auth-width));
    block-size: 100%;
    min-block-size: 0;
    min-inline-size: 0;
  }
  .reference-header { z-index: 2; }
  .reference-header > .settings-leading-action { justify-self: start; }
  .collection-picker { grid-column: 2 / -1; min-width: 0; }
  .collection-picker :global(.current) {width:100%;min-height:var(--editor-row-height);}
  .field-label {flex:1;min-width:0;}
  .field-value {max-width:50%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
  .chevron {display:inline-flex;flex:none;}
  .collection-picker :global(.current[aria-expanded=true] .chevron) {transform:rotate(90deg);}
  .empty-section {min-inline-size:0;}
  .reference-stage {
    position:relative; isolation:isolate; display:grid; grid-template:minmax(0,1fr) / minmax(0,1fr);
    min-width:0; min-height:0; overflow:clip; pointer-events:auto;
    /* The dock already leaves one settings gutter above and below the canvas. */
    margin-inline: max(var(--auth-gap), env(safe-area-inset-left)) max(var(--auth-gap), env(safe-area-inset-right));
    border: 1px solid var(--line);
    border-radius: var(--glass-surface-radius);
  }
  .reference-stage :global(.material-specimen) {
    position:absolute; width:min(324px,82cqw,85cqh); aspect-ratio:324 / 152; box-sizing:border-box; border-radius:var(--material-preview-radius);
  }
  .reference-stage :global(.material-board) {position:relative;width:100%;height:100%;container-type:size;}
  .reference-stage :global(.material-specimen.draggable) {cursor:grab;touch-action:none;user-select:none;}
  .reference-stage :global(.material-specimen:focus) {z-index:1;}
  .reference-stage :global(.material-specimen.draggable:active) {cursor:grabbing;}
  @media(max-width:767px) {
    .reference-stage :global(.material-board:has([data-material-sample]) .material-specimen) {
      width:min(324px, calc((100cqw - 24px) / 2), 85cqh);
    }
    .reference-editor {grid-template-rows:var(--segment-height) minmax(0,1fr);}
    .reference-editor > :global(.workspace), .reference-editor > .empty-section {
      margin-block-start:calc(var(--sidebar-preview-height) + var(--auth-gap));
    }
  }
  .material-thumbnail {width:100%;height:40px;border-radius:8px;display:grid;place-items:center;}
  .material-thumbnail span {width:50px;height:24px;border:1px solid color-mix(in srgb,var(--white) 35%,transparent);border-radius:8px;background:color-mix(in srgb,var(--white) 20%,transparent);}
</style>
