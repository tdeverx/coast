import { readFileSync } from 'node:fs';

import { migrateFieldRows } from './field-migrations.mjs';
import { migrateApprovedConsumers } from './approved-migrations.mjs';
import { moves, destinations, splits } from './consolidation.mjs';

// Only the After bundle passes through this plugin. Edit the real definitions
// once so that direct, relative, recursive and deeply nested imports all agree.
// Abort on source drift rather than silently showing a partially applied example.
export function applyProposal(source, file) {
  if (!file.endsWith('.svelte') && !file.endsWith('.ts')) return;
  let code = source;
  function edit(from, to) {
    const next = code.replaceAll(from, to);
    if (next === code) throw Error(`Review edit no longer matches ${file}: ${from}`);
    code = next;
  }
  function section(start, end, replacement) {
    const i = code.indexOf(start);
    const j = code.indexOf(end, i + start.length);
    if (i < 0 || j < 0) throw Error(`Review section missing in ${file}: ${start}`);
    edit(code.slice(i, j), replacement);
  }

  if (file===decodeURIComponent(new URL('../../../src/lib/ui/components/ChoiceGroup.svelte',import.meta.url).pathname)) {
    return readFileSync(new URL('./ChoiceGroup.svelte',import.meta.url),'utf8')
      .replaceAll("from './","from '/docs/audits/2026-12-14-ui/");
  }
  if (file.endsWith('/ui/controls/menu.svelte.ts')) {
    edit('const right = parentBounds.right + 4;\n      const leftEdge = parentBounds.left - menu.width - 4;',
      'const overlap = 6;\n      const right = parentBounds.right - overlap;\n      const leftEdge = parentBounds.left - menu.width + overlap;');
  }
  if (file.endsWith('/ui/components/RowFilter.svelte')) {
    edit("  import ChoiceGroup from './ChoiceGroup.svelte';","  import MenuFilterItems from '/docs/audits/2026-12-14-ui/MenuFilterItems.svelte';");
    section('    {#each sections as section, sectionIndex}', '    {#if actions}', '    <MenuFilterItems {groups} inline={!(submenus ?? !selection)}/>\n');
  }
  if (file.endsWith('/ui/components/Shelf.svelte')) {
    edit("  import RowFilter from './RowFilter.svelte';", "  import RowMenu from '/docs/audits/2026-12-14-ui/RowMenu.svelte';");
    edit("  import RowStyleMenu from './RowStyleMenu.svelte';\n", '');
    edit("  import { availabilityControl } from '#lib/ui/controls/actions.js';\n", '');
    edit("  import RowMenu from '/docs/audits/2026-12-14-ui/RowMenu.svelte';", "  import RowMenu from '/docs/audits/2026-12-14-ui/RowMenu.svelte';\n  import {createRowFacets} from '/docs/audits/2026-12-14-ui/row-facets.svelte.ts';");
    edit('  const displayResetKey = $derived(', `  const rowFacets = createRowFacets<T>(()=>({
    enabled:!adapter&&!hasMore&&!onpage&&!pageUrl&&!children&&!panels&&!journal,
    items:selection.items,baseline:selection.sourceItems
  }));
  const displayResetKey = $derived(`);
    edit('selection.resetKey,\n    adapter?', 'selection.resetKey, rowFacets.key,\n    adapter?');
    edit('items:selection.items,row:', 'items:rowFacets.items,row:');
    edit('|| selection.filtered', '|| selection.filtered || rowFacets.filtered');
    edit('selection.filtered ? \'No titles', '(selection.filtered || rowFacets.filtered) ? \'No titles');
    edit('...headerControls.groups, ...filterGroups.map', '...headerControls.groups, ...shelfControls(rowFacets.controls,selectControl).groups.filter(group=>!headerControls.groups.some(existing=>existing.label===group.label||group.label===\'Availability\'&&existing.section===\'access\')), ...filterGroups.map');
    edit('combineFilterResets(filterReset, adapter', 'combineFilterResets(filterReset, rowFacets.reset, adapter');
    edit('let styleMenu = $state<RowStyleMenu>();', `let rowMenu = $state<RowMenu>();
  const canEditArtwork = $derived(displaySize !== 'panel' && page.data.user?.role === 'admin' && !readOnly());
  const hasRowMenu = $derived(!!(groups.length || adapter?.sequence || adapter?.actions?.length || actions || canEditArtwork));`);
    edit("if (displaySize !== 'panel') return contextGesture(node, point => styleMenu?.openAt(point));", "if (hasRowMenu) return contextGesture(node, point => rowMenu?.openAt(point));");
    section('{#snippet availabilityToggles()}', '{#snippet sectionSegments()}', `{#snippet rowOptions()}
  {#if hasRowMenu}<RowMenu bind:this={rowMenu} title={displayTitle} {groups} reset={groups.length?resetFilters:undefined}
    actions={adapter?.sequence || adapter?.actions?.length || actions ? menuActions : undefined}
    admin={canEditArtwork} {artworkOptions} mediaKind={displayMediaKind}
    bind:overridePriority={rail.overridePriority} bind:overrideShape={rail.overrideShape}
    bind:overrideArtwork={rail.overrideArtwork} bind:overrideOverlay={rail.overrideOverlay}/>
  {/if}
{/snippet}
`);
    edit(/^ *\{@render availabilityToggles\(\)\}\n/gm, '');
    edit('{#if groups.length || adapter?.sequence || adapter?.actions?.length || actions}<RowFilter {groups} reset={resetFilters} actions={adapter?.sequence || adapter?.actions?.length || actions ? menuActions : undefined} />{/if}', '{@render rowOptions()}');
    section("  {#if displaySize !== 'panel'}<RowStyleMenu", '  {@render before?.()}', '');
  }
  if (file.endsWith('/ui/shelves/library.svelte.ts')) {
    // Library source APIs already accept these filters, regardless of row/grid.
    edit("...getOptions().entitySegments&&!container&&entity!=='artist'?[", "...(getOptions().entitySegments||layout==='row'&&!preview)&&!container&&entity!=='artist'?[");
    edit("...layout==='grid'&&!preview?[", "...!preview?[");
  }
  const menuFieldImport = '  import FieldItem from "/docs/audits/2026-12-14-ui/FieldItem.svelte";';
  if (file.endsWith('/components/IntegrationSettings.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n  import {useMenuPreview} from "#lib/ui/controls/menu-preview.js";\n  const integrationMenuPreview=useMenuPreview();');
    edit('{#if onreturn}', `{#if integrationMenuPreview?.conditions.integrationEnabled !== undefined && providers[0]}
  {@render serviceDetails(providers[0])}
{:else if onreturn}`);
  }
  if (file.endsWith('/components/PartyMenu.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n'+menuFieldImport);
    section('    <label class="offset-control"', '    <Button item onclick={()=>setSyncPreferences({offsetSeconds:0})}>', `    <div data-menu-interactive>
      <FieldItem label="Personal playback offset" hideLabel
        control={{kind:'range',menu:true,min:-5,max:5,step:0.1,value:String(preferences.offsetSeconds),
          valueText:preferences.offsetSeconds.toFixed(1)+' seconds',onvalue:value=>setSyncPreferences({offsetSeconds:Number(value)})}}/>
    </div>
`);
  }
  if (file.endsWith('/components/WorkListActions.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n'+menuFieldImport);
    edit('let input = $state<HTMLInputElement>()', 'let form = $state<HTMLFormElement>()');
    edit('input?.focus();', "form?.querySelector('input')?.focus();");
    edit('<form class="new-list"', '<form bind:this={form} class="field-list-editor"');
    section('  .new-list {', '</style>', '  .field-list-editor{display:grid;gap:var(--menu-inset)}\n');
    section('      <input bind:this={input}', '      <Button item type="submit"', `      <FieldItem label="List name" hideLabel disabled={creating.busy}
        control={{kind:'text',menu:true,value:name,placeholder:'List name',maxLength:120,autocomplete:'off',required:true,onvalue:value=>name=value}}/>
`);
  }
  if (file.endsWith('/components/PersistentPlayer.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n'+menuFieldImport);
    section('          <div class="volume" data-menu-interactive>', '          {#if audioMode && !sharedMode}', `          <div data-menu-interactive>
            <FieldItem label="Volume" icon={player.muted?'muted':'volume'}
              control={{kind:'range',menu:true,min:0,max:1,step:0.05,value:String(volume),
                valueText:Math.round(volume*100)+' percent'+(player.muted?', muted':''),
                onvalue:value=>{volume=Number(value);if(player.muted)mutePlayback(false);}}}/>
          </div>
`);
  }
  if (file.endsWith('/components/SubtitleMenu.svelte')) {
    edit(`<span class="release menu-row-copy"><span>{result.name}</span>\n            <small>{controls.downloading === result.id ? 'Downloading…' : [result.exact ? 'Exact match' : '', result.sdh ? 'SDH' : '', result.forced ? 'Forced' : ''].filter(Boolean).join(' · ')}</small>\n          </span>`, '');
    edit('onclick={() => void controls.download(result)}>', `onclick={() => void controls.download(result)} text={result.name}
          menuDetail={controls.downloading===result.id?'Downloading…':[result.exact?'Exact match':'',result.sdh?'SDH':'',result.forced?'Forced':''].filter(Boolean).join(' · ')}>`);
  }
  if (file.endsWith('/components/WorkActions.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n'+menuFieldImport);
    edit('<script lang="ts">','<script lang="ts">\n  import FieldGroupAction from "/docs/audits/2026-12-14-ui/FieldGroupAction.svelte";');
    section('  <div class="quick-actions"', "{:else if section === 'relationships'}", `  {#snippet mainActions()}
    {#each controls as control}
      {#if control.icon}
        <FieldGroupAction icon={control.icon} label={control.label??control.text??'Action'}
          selected={control.checked} disabled={control.disabled} onclick={event=>control.onclick?.(event)}/>
      {/if}
    {/each}
  {/snippet}
  <FieldItem label="Main actions" actionDistribution="even" actionGroup={mainActions}/>
`);
    section('<style>', '</style>', '<style>');
  }
  if (file.endsWith('/components/ReactionActions.svelte')) {
    edit("  import Button from '#lib/ui/components/Button.svelte';", "  import Button from '#lib/ui/components/Button.svelte';\n  import FieldChoiceCopy from '/docs/audits/2026-12-14-ui/FieldChoiceCopy.svelte';\n  import FieldGroupAction from '/docs/audits/2026-12-14-ui/FieldGroupAction.svelte';\n"+menuFieldImport);
    section(' {#snippet trigger()}', '</Button>{/if}', ` {#snippet trigger()}{#if nested}<FieldChoiceCopy label={selected?'Reaction · '+selected:'Reaction'} icon="smile" branch/>{:else if selected}<span class="selected-emoji">{selected}</span>{:else}<Icon name="smile" size={20} />{/if}{/snippet}
  {#snippet reactions()}
    {#each emojis as emoji}<FieldGroupAction {emoji} label={reactionLabels[emoji]} selected={selected===emoji}
      disabled={resource.busy || mutation.busy} onclick={()=>react(emoji)}/>{/each}
  {/snippet}
  <FieldItem label="Reactions" actionGroup={reactions}/>
`);
    section(' .reaction-strip{', '</style>', '');
  }
  if (file.endsWith('/work-menu/ScreenActions.svelte')) {
    section('      <Button menu label="Create disposable link" icon="link" panel>', "        {@render content('disposable-link')}", `      <Button menu label="Create disposable link" icon="link" panel menuDetail="No sign-in · expires">
`);
  }
  if (file.endsWith('/work-menu/CatalogueActions.svelte')) {
    section('            <Button item icon="link" onclick={() => { sharingOpen = true; }}>', '            {#if socialAllowed || planningAllowed}', `            <Button item icon="link" text="Create disposable link…" menuDetail="No sign-in · expires"
              onclick={() => { sharingOpen = true; }}/>
`);
    edit(`<span class="menu-row-copy"><span>{choice.platform||'Playthrough'}</span><small>{displayLabel(choice.status)} · {choice.progressPercent}% · {new Date(choice.createdAt).toLocaleDateString()}</small></span>`, '');
    edit("onclick={()=>chosenPlaythrough=choice.id}>", "onclick={()=>chosenPlaythrough=choice.id} text={choice.platform||'Playthrough'} menuDetail={displayLabel(choice.status)+' · '+choice.progressPercent+'% · '+new Date(choice.createdAt).toLocaleDateString()}>");
  }
  if (file.endsWith('/ui/components/SegmentedControl.svelte')) {
    return readFileSync(new URL('./Segment.svelte', import.meta.url), 'utf-8')
      .replace("from './StrictButton.svelte'", "from '/docs/audits/2026-12-14-ui/StrictButton.svelte'");
  }
  if (file.endsWith('/materials/sliding-pill.ts')) {
    edit('allowPointerPreview?: () => boolean)', 'allowPointerPreview?: () => boolean, followFocus = true)');
    edit('  const focusIn = (event: FocusEvent) => {', '  const focusIn = (event: FocusEvent) => {\n    if (!followFocus) return;');
  }
  if (file.endsWith('/auth/ui/ProfileArtworkPicker.svelte')) {
    edit('  let packCarousel = $state<ReturnType<typeof SegmentedControl>>();\n', '');
    section('<div class="pack-selector">', '<div class="artwork-search">', `<div class="pack-selector" data-segment-host>
  <SegmentedControl arrows label="Avatar pack" value={pack} options={avatarPacks} onchange={selectPack} />
</div>
`);
  }
  if (file.endsWith('/editor/CardLayoutEditor.svelte')) {
    edit('  let sectionCarousel: ReturnType<typeof SegmentedControl>;\n', '');
    section('      <div class="settings-segments editor-options-footer"', '    </section>', `      <div class="settings-segments editor-options-footer" data-segment-host class:settings-page-controls={inSidebar}>
        <SegmentedControl arrows label="Settings section" value={settingsSection}
          options={settingsSections} onchange={selectSettingsSection} />
      </div>
`);
  }
  if (file.endsWith('/ui-preview/Workspace.svelte')) {
    edit('  let carousel: ReturnType<typeof SegmentedControl>;\n', '');
    section('    <footer class="editor-options-footer">', '    </footer>', `    <footer class="editor-options-footer" data-segment-host>
      <SegmentedControl arrows label="Settings section" options={panels} value={panel}
        onchange={(next, step) => { direction = step; panel = next; }} />
`);
  }
  if (file.endsWith('/ui-preview/ProductionExamples.svelte')) {
    edit('  let carousel = $state<{ step(direction: -1 | 1): void }>(null!);\n', '');
    section("      {#if scenario === 'overflow'}", "    {:else if name === 'onboarding.services'}", `      <div class="narrow-segment"><SegmentedControl arrows={scenario !== 'overflow'} label="Sections"
        options={sections} value={currentSection} onchange={changeSection}/></div>
`);
  }

  if (file.endsWith('.svelte') && code.includes('<SegmentedControl')) {
    code = code.replace(/<SegmentedControl\b[^>]*\{layeredGlass\}[^>]*>/g,
      tag => tag.replace(' {layeredGlass}', ''));
    if (file.endsWith('/components/Shelf.svelte'))
      edit(' layeredGlass={layeredGlass && index === 0} onchange=', ' onchange=');
  }

  const sharedMotion = "import { motion } from '/docs/audits/2026-12-14-ui/motion.js';";
  if (file.endsWith('/auth/ui/SegmentPanels.svelte') || file.endsWith('/editor/SettingsPanels.svelte')) {
    edit("import { cubicInOut } from 'svelte/easing';", sharedMotion);
    edit('duration: 300, easing: cubicInOut,', '...motion(),');
  } else if (file.endsWith('/settings/page-motion.ts')) {
    edit("import { cubicOut } from 'svelte/easing';", sharedMotion);
    edit('duration: 280,\n    easing: cubicOut,', '...motion(),');
  } else if (file.endsWith('/auth/ui/AuthSurface.svelte')) {
    edit('children, anchor = false', 'children, fieldSurface = false, stableFrame = false, plateBlockSize, framePadding = true, paintPlate = true, anchor = false');
    edit('children: Snippet; anchor?', 'children: Snippet; fieldSurface?: boolean; stableFrame?: boolean; plateBlockSize?: number; framePadding?: boolean; paintPlate?: boolean; anchor?');
    edit('class="menu-surface credential-fields" class:glass={material}', 'class="menu-surface credential-fields" data-field-surface={fieldSurface || undefined} class:flush-field={fieldSurface && !framePadding} class:glass={material && !fieldSurface}');
    edit("enabled: material, variant: 'clear'", "enabled: material && !fieldSurface, variant: 'clear'");
    edit('      {#if resizable}', `      {#if fieldSurface && material && paintPlate}
        <!-- Keep the filter behind the rows, not around them. Nested controls sample this painted plate. -->
        <div class="field-glass-plate glass" aria-hidden="true"
          style:block-size={plateBlockSize === undefined ? undefined : plateBlockSize + 'px'}
          use:liquidGlass={{ variant: 'clear', renderer: resizable || stableFrame ? 'css' : 'auto' }}></div>
      {/if}
      {#if resizable}`);
    edit('  .resizable, .resizable', `  .credential-fields[data-field-surface] { isolation: isolate; }
  .credential-fields > .field-glass-plate { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; }
  .credential-fields[data-field-surface] > :global(.menu-content) { position: relative; z-index: 1; }
  .credential-fields.flush-field { padding-block: 0; }
  .credential-fields.flush-field > :global(.menu-content) { padding-inline: 0; }
  .resizable, .resizable`);
    edit("import { fade } from 'svelte/transition';", "import { fade } from 'svelte/transition';\n  "+sharedMotion);
    edit("return fade(node, { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240 });", "return fade(node, motion('--fast'));");
  } else if (file.endsWith('/editor/CardLayoutEditor.svelte')) {
    edit("import { backOut, cubicIn } from 'svelte/easing';", sharedMotion);
    edit(/duration: inSidebar && !matchMedia\('[^']+'\).matches \? (320|150) : 0,\s*easing: (backOut|cubicIn),/g,
      '...(inSidebar ? motion() : {duration:0}),');
    edit('0.92 + 0.08 * progress','0.97 + 0.03 * progress');
    edit('Math.min(1, progress * 1.7)', 'progress');
  }

  // Transform the actual call sites, including imports in lazy panels.
  if (file.endsWith('.svelte') && !file.endsWith('/Specimen.svelte')) {
    for (const [from, target, props] of [
      ['SettingsSwitch','components/Field','toggle row'],
      ['PreviewToggle','components/Field','toggle row'],
      ['Toggle','components/Field','toggle'],
      ['SettingsChoice','components/Field','topLayer'],
      ['PreviewSelect','components/Field',''],
      ['SettingsField','components/Field','surface class="menu-row"'],
      ['InlineField','components/Field','class="menu-row"']
    ]) {
      if (!code.includes('<'+from) || (from==='InlineField' && file.endsWith('/components/AccountFields.svelte'))) continue;
      const path = new RegExp('import '+from+' from [\'"][^\'"]*'+from+'\\.svelte[\'"]');
      if (!path.test(code)) continue;
      code = code.replace(path, `import ${from} from '#lib/ui/${target}.svelte'`);
      code = code.replace(new RegExp('<'+from+'\\b([^>]*)','g'),(_,attributes)=>
        '<'+from+' '+props+(from==='InlineField'&&!attributes.includes('hideLabel')?' hideLabel':'')+attributes);
    }
  }

  // One native meter for passive playback/reading and determinate or pending work.
  if (file.endsWith('/components/OperationProgress.svelte')) {
    edit('label,processed,total,valueText}:{', 'label,processed,total,valueText,passive=false}:{passive?:boolean;');
    edit('</script>', `  const amount=$derived(known ? Math.min(Math.max(0,Number.isFinite(processed)?processed:0),total!) : undefined);
</script>`);
    edit('<progress aria-label={label} aria-valuetext={valueText ??', '<progress class:passive aria-label={label} aria-valuetext={valueText ?? (passive && amount!==undefined ? Math.round(amount * 100) + "%" : undefined) ??');
    edit('value={known?Math.min(Math.max(0,processed),total!):undefined}', 'value={amount}');
    edit('background:var(--line);border-radius:99px;', 'background:var(--progress-track-background,var(--line));border-radius:99px;');
    edit('background:var(--ink);border-radius:99px;', 'background:var(--progress-fill-background,var(--ink));border-radius:99px;');
    edit('</style>', `  progress.passive {
    display:block;appearance:none;height:100%;pointer-events:none;
    --progress-track-background:color-mix(in srgb,var(--white) 27%,transparent);
    --progress-fill-background:currentColor;
    background:var(--progress-track-background);
  }
</style>`);
  } else if (file.endsWith('/analytics/ReportView.svelte')) {
    edit('<script lang="ts">', `<script lang="ts">
  import OperationProgress from '#lib/ui/components/OperationProgress.svelte';`);
    edit(/<progress [^>]+><\/progress>/g, '<OperationProgress label={item.label} processed={item.fraction} total={1} valueText={Math.round(100*Math.min(1,Math.max(0,item.fraction)))+"%"} />');
    edit(/  progress \{[^}]+\}/g, '');
  } else if (code.includes('<ProgressBar') && file.endsWith('.svelte')) {
    if (file.endsWith('/ui-preview/Demo.svelte')) {
      edit('/components/${component}.svelte', "/components/${component==='ProgressBar'?'OperationProgress':component==='InlineField'?'Field':component}.svelte");
      edit('<InlineField label="Username"', '<InlineField class="menu-row" hideLabel label="Username"');
    } else {
      edit(/import ProgressBar from '[^']+';/g, code.includes('import OperationProgress from') ? '' : "import OperationProgress from './OperationProgress.svelte';");
    }
    const meter = file.endsWith('/ui-preview/Demo.svelte') ? 'ProgressBar' : 'OperationProgress';
    edit(/<ProgressBar (?:progress=)?\{([^}]+)\}([^>]*)\/>/g,
      (_,amount,props)=>'<'+meter+' passive processed={'+amount+'} total={1} '+(props.trim()||'label="Playback progress"')+' />');
  }

  // Reserve the same Small pill for resets in the editor header and its rows.
  if (file.includes('/ui/cards/editor/') && code.includes('<Button size="icon" class="settings-trailing-action"')) {
    edit('<Button size="icon" class="settings-trailing-action"', '<Button actionSize="small" size="icon" class="settings-trailing-action"');
  }

  if (file.endsWith('/components/Button.svelte')) {
    edit("  import Button from './Button.svelte';", "  import Button from './Button.svelte';\n  import ContentShimmer from '/docs/audits/2026-12-14-ui/ContentShimmer.svelte';\n  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';\n  import FieldChoiceCopy from '/docs/audits/2026-12-14-ui/FieldChoiceCopy.svelte';");
    // Retain the live menu, link, material lifecycle, disabled and form behaviour.
    edit('type ButtonProps = {', `type StrictButtonContent =
    | { text: string; icon?: IconName; label?: never }
    | { text?: never; icon: IconName; label: string };
  type ButtonProps = {
    actionSize?: 'badge' | 'small' | 'regular' | 'large'; finish?: 'glass' | 'clear';
    segmentOption?: { index: number; item: number; copy: number; clone: boolean; selected: boolean; indicator: boolean; current: boolean };
    fieldGroup?:{reaction?:boolean;rating?:boolean;ratingValue?:number;previewHover?:boolean;onpointermove?:(event:PointerEvent)=>void;onfocus?:(event:FocusEvent)=>void;onblur?:()=>void;onkeydown?:(event:KeyboardEvent)=>void};
    menuDetail?: string; fieldMenuRow?: boolean; compactFieldMenu?: boolean; ownedButton?: boolean; iconShape?: 'circle' | 'pill'; static?: boolean; feedback?: 'hover' | 'none'; busy?: boolean; busyColor?: string; shimmer?: boolean; shimmerArtwork?: string[]; glyph?: boolean; popup?: 'dialog' | 'menu'; expanded?: boolean; controls?: string; describedBy?: string; actionActive?: boolean; disclosureMotion?: 'turn';`);
    edit('  );\n  let {', `  ) & (
    | { contentSpec?: never }
    | { contentSpec: StrictButtonContent; children?: never; text?: never; icon?: never; label?: never; trigger?: never; glyph?: never; menu?: false }
  );
  let {`);
    edit('children, text, icon, id: suppliedId', 'actionSize, finish, segmentOption, fieldGroup, menuDetail, fieldMenuRow, compactFieldMenu, ownedButton, iconShape, static: staticMode = false, feedback, busy, busyColor, shimmer, shimmerArtwork, glyph, popup, expanded, controls, describedBy, actionActive, disclosureMotion, contentSpec, children, text: legacyText, icon: legacyIcon, id: suppliedId');
    edit("form, label, title, pressed", "form, label: legacyLabel, title, pressed");
    edit('  const id = $props.id();', `  const strictContent = $derived.by(() => {
    if (!contentSpec) return undefined;
    const hasText = !!contentSpec.text?.trim();
    if (!hasText && (!contentSpec.icon || !contentSpec.label?.trim()))
      throw Error('Button requires text or a named icon');
    return contentSpec;
  });
  const text = $derived(strictContent?.text ?? legacyText);
  const icon = $derived(strictContent?.icon ?? legacyIcon);
  const label = $derived(strictContent?.label ?? legacyLabel);
  const id = $props.id();`);
    section('  const usesMaterial =', '  const role =', `  const row = $derived(item || nested || triggerClass?.split(' ').includes('menu-row'));
  const iconOnly = $derived(glyph ?? (!text && (menu || (!!icon && !children))));
  const target = $derived.by(() => {
    if (row) return undefined;
    if (actionSize === 'large' && !iconOnly) throw Error('Large Button requires an icon');
    return actionSize ?? (compact ? 'small' : 'regular');
  });
  const actionFinish = $derived(finish ?? (compact || emphasis === 'subtle' || size === 'icon' || (menu && !material) ? 'clear' : 'glass'));
  const usesMaterial = $derived(!row && actionFinish === 'glass');
  const controlMaterial: GlassVariant = 'clear';
  const visualFeedback = $derived(feedback ?? (staticMode ? 'none' : 'hover'));
  const controlClass = $derived([row ? 'menu-row' : iconOnly ? 'icon-button' : 'button', triggerClass, className].filter(Boolean).join(' '));
`);
    edit('{#if menu && trigger}{@render trigger()}', `{#if !row && !menu && !children && text}
    <Label scale={target} spacing="button" {text} {icon} filled={pressed ?? actionActive} shimmer={labelSweep}/>
  {:else if !row && !menu && !children && icon}
    <Label scale={target} spacing="button" {icon} filled={pressed ?? actionActive} shimmer={labelSweep}/>
  {:else if menu && trigger}{@render trigger()}`);
    // Menus share Field's row copy even when using Button for activation, links or controller focus.
    edit('{:else if menu && trigger}{@render trigger()}', `{:else if menu && trigger}{@render trigger()}
  {:else if item || nested}
    <FieldChoiceCopy label={text ?? label ?? ''} {icon} body={item&&!text?children:undefined}
      detail={menuDetail} note={item && checked && showCheckmark ? 'Selected' : undefined}
      filled={checked ?? pressed} {danger} branch={branch || menu && nested}
      trailing={submenuIcon} primary={!!primaryAction}/>`);
    edit('filled={checked ?? pressed}', 'scale={target} filled={checked ?? pressed ?? actionActive}');
    // Keep one label in flow so the control can grow with its content.
    edit('{:else}{text}{#if !menu}', `{:else}{#if text && !row}
      <span class="action-copy-ink" class:with-action-icon={!!icon} data-action-copy={text}>{text}</span>{:else}{text}{/if}{#if !menu}`);
    edit('  function activate(event: MouseEvent)', `  let hoverSweep = $state(false);
  const toggleSweep = $derived(ownedButton && (pressed === true || actionActive) && !disabled && !staticMode);
  const transientSweep = $derived(ownedButton && (fieldGroup?.rating ? fieldGroup.previewHover : hoverSweep) && !disabled && visualFeedback !== 'none');
  const labelSweep = $derived(ownedButton || busy || shimmer !== undefined ? {
    active: !!(busy || shimmer || toggleSweep || transientSweep),
    colour: busy || shimmer ? (busyColor || 'var(--white)') : danger ? 'var(--danger)' : 'var(--white)',
    artwork: shimmerArtwork
  } : undefined);
  function watchShimmerHover(node: HTMLElement) {
    if (!ownedButton) return;
    const fixture = node.closest('[data-button-preview]');
    let pointer = false;
    const sync = () => { hoverSweep = pointer || fixture?.getAttribute('data-button-preview') === 'pin-hover'; };
    const enter = (event: PointerEvent) => { if (event.pointerType !== 'touch') { pointer = true; sync(); } };
    const leave = () => { pointer = false; sync(); };
    node.addEventListener('pointerenter', enter);
    node.addEventListener('pointerleave', leave);
    node.addEventListener('pointercancel', leave);
    const observer = fixture ? new MutationObserver(sync) : undefined;
    if (fixture) observer?.observe(fixture, {attributes:true, attributeFilter:['data-button-preview']});
    sync();
    return { destroy() {
      node.removeEventListener('pointerenter', enter);
      node.removeEventListener('pointerleave', leave);
      node.removeEventListener('pointercancel', leave);
      observer?.disconnect();
    } };
  }
  function activate(event: MouseEvent)`);
    edit('{#snippet buttonContent()}', `{#snippet face()}
  {#if !row && !menu && !children && (text || icon)}{@render content()}
  {:else if labelSweep}<ContentShimmer active={labelSweep.active} colour={labelSweep.colour}
    artwork={labelSweep.artwork}>{@render content()}</ContentShimmer>
  {:else}{@render content()}{/if}
{/snippet}
{#snippet buttonContent()}`);
    edit('{@render content()}</span>{:else}{@render content()}{/if}', '{@render ink()}</span>{:else}{@render ink()}{/if}');
    edit('{#snippet buttonContent()}', `{#snippet ink()}
  {#if target}<span class="button-ink">{@render face()}</span>{:else}{@render face()}{/if}
{/snippet}
{#snippet buttonContent()}`);
    edit('disabled: () => disabled,', 'disabled: () => disabled || !!busy,');
    edit('    if (disabled) {event.preventDefault();', '    if (busy) {event.preventDefault(); return;}\n    if (disabled) {event.preventDefault();');
    edit('href={disabled ? undefined : href}', 'href={disabled || busy ? undefined : href}');
    edit("role={role ?? (disabled ? 'link' : undefined)}", "role={role ?? (disabled || busy ? 'link' : undefined)}");
    edit('tabindex={disabled ? -1 : undefined}', 'tabindex={disabled || busy || segmentOption?.clone ? -1 : undefined}');
    edit('aria-disabled={disabled || undefined}', 'aria-disabled={disabled || busy || undefined} aria-busy={busy || undefined}');
    // Metadata reuses the badge shell without a focus stop or activation handler.
    edit('{#if href && !menu}<a class={controlClass}', `{#if staticMode}
    <span class={controlClass} class:glass={usesMaterial} data-static {title} role={label ? 'img' : undefined} aria-label={label}
      use:surfaceMaterial={{enabled:usesMaterial,variant:controlMaterial,blur:fallback}}>{@render buttonContent()}</span>
  {:else if href && !menu}<a class={controlClass}`);
    edit('use:surfaceMaterial={{enabled:usesMaterial', 'use:watchShimmerHover use:surfaceMaterial={{enabled:usesMaterial');
    edit("const role = $derived(item || (menu && nested)", "const role = $derived(fieldGroup && insideMenu ? (fieldGroup.rating ? 'menuitemradio' : pressed === undefined ? 'menuitem' : 'menuitemcheckbox') : item || (menu && nested)");
    edit('aria-pressed={pressed} aria-checked={checked}', 'aria-pressed={fieldGroup && insideMenu ? undefined : pressed} aria-checked={fieldGroup && insideMenu ? pressed : checked}');
    edit('data-menu-keep-open={menu || item && keepOpen ? true : undefined}', 'data-menu-keep-open={fieldGroup || menu || item && keepOpen ? true : undefined} data-field-group-control={fieldGroup ? "" : undefined} data-field-reaction={fieldGroup?.reaction || undefined} data-field-star={fieldGroup?.rating || undefined} data-rating-choice={fieldGroup?.ratingValue} data-field-star-hover={fieldGroup?.previewHover || undefined} data-menu-focus={fieldGroup ? "" : undefined}');
    edit('onkeydown={controller?.triggerKey} onpointerenter={controller?.hoverTrigger}', 'onkeydown={fieldGroup?.onkeydown ?? controller?.triggerKey} onpointerenter={controller?.hoverTrigger} onpointermove={fieldGroup?.onpointermove} onfocus={fieldGroup?.onfocus} onblur={fieldGroup?.onblur}');
    edit('class={controlClass}', 'class={controlClass} data-field-row={!!(item || nested || fieldMenuRow&&row) || undefined} data-owned-button={ownedButton || undefined} data-button-active={ownedButton && (actionActive || fieldGroup && pressed === true) || undefined} data-icon-shape={iconOnly ? iconShape : undefined} data-feedback={visualFeedback} data-action={target} data-finish={row ? undefined : actionFinish} data-glyph={!row && iconOnly || undefined} data-disclosure-motion={ownedButton && iconOnly ? disclosureMotion : undefined}');
    edit('data-action={target} data-finish=', 'data-action={target} data-segment-option={!!segmentOption || undefined} data-index={segmentOption?.index} data-segment-item={segmentOption?.item} data-segment-copy={segmentOption?.copy} data-segment-clone={segmentOption?.clone || undefined} data-segment-selected={segmentOption?.selected || undefined} aria-hidden={segmentOption?.clone || undefined} data-indicator={segmentOption?.indicator ? "" : undefined} data-finish=');
    edit('id={suppliedId} href={disabled || busy ? undefined : href}', 'id={suppliedId} aria-current={segmentOption?.current ? "page" : undefined} href={disabled || busy ? undefined : href}');
    edit(' {type} hidden={hideTrigger}', ' {type} tabindex={segmentOption?.clone ? -1 : undefined} hidden={hideTrigger}');
    edit('disabled={disabled && !(item && disabledReason)}', 'disabled={busy || (disabled && !(item && disabledReason))}');
    edit("aria-haspopup={menu || branch ? 'menu' : undefined}", "aria-haspopup={menu || branch ? 'menu' : popup}");
    edit('aria-expanded={controller?.open} aria-controls={menu ? `${id}-menu` : undefined}', 'aria-expanded={controller?.open ?? expanded} aria-controls={menu ? `${id}-menu` : controls}');
    edit('aria-describedby={disabled && disabledReason ? `${id}-reason` : undefined}', 'aria-describedby={disabled && disabledReason ? `${id}-reason` : describedBy}');
    edit("enabled:controller.open,variant:'glassDark',blur:false", "enabled:controller.open,variant:'glassDark',blur:true");
    edit('class:menu-panel={panel}', 'data-menu-glass data-compact-field-menu={compactFieldMenu || fieldMenuRow || undefined} class:menu-panel={panel}');
    edit('data-static {title}', "data-static class:control-danger={danger} {title}");
    section('  .button.control-standard {', '</style>', '');
  } else if (file.endsWith('/components/Icon.svelte')) {
    edit('    MinusSignCircleIcon,','    MinusSignCircleIcon, MinusSignIcon,');
    edit('    StarIcon,','    StarIcon, TrophyIcon,');
    edit('    star: StarIcon,','    star: StarIcon, trophy: TrophyIcon,');
    edit('    plus: PlusSignIcon,','    plus: PlusSignIcon, minus: MinusSignIcon,');
    edit('    ArrowRight01Icon,','    ArrowRight01Icon, UnfoldMoreIcon,');
    edit('    right: ArrowRight01Icon,','    right: ArrowRight01Icon, chevronsUpDown: UnfoldMoreIcon,');
    edit("  import { HugeiconsIcon } from '@hugeicons/svelte';", "  import { HugeiconsIcon } from '@hugeicons/svelte';\n  import { labelScale } from '/docs/audits/2026-12-14-ui/label-scale.mjs';");
    edit('let { name, size = 20, filled }: { name: IconName; size?: number; filled?: boolean } = $props();', `let { name, size: legacySize = 20, filled, scale }: {
    name: IconName; size?: number; filled?: boolean; scale?: keyof typeof labelScale
  } = $props();
  const preset = $derived(scale ? labelScale[scale] : undefined);
  const size = $derived(preset?.size ?? legacySize);`);
    edit('{size}\n    strokeWidth={2}', '{size}\n    data-icon-size={scale}\n    strokeWidth={showFill && name !== \'star\' ? 2 : preset?.stroke ?? 2}');
  } else if (file.endsWith('/components/Heading.svelte')) {
    edit("  import Icon from './Icon.svelte';", "  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';");
    section('    {#if href}<a class="chevron-link"', '\n    {:else}{title}{/if}',
      "    {#if href}<Label scale=\"heading\" {href} text={title} linkLabel={'View all '+title} detailSection={variant!=='page'}/>");
    edit('{:else}{title}{/if}', '{:else}<Label scale="heading" text={title}/>{/if}');
    section('  a {', '</style>', '');
  } else if (file.endsWith('/components/Brand.svelte')) {
    edit('<script lang="ts">', "<script lang=\"ts\">\n  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';");
    edit('<span class="brand"><span class="brand-mark" style:width={\`${size}px\`} style:height={\`${size}px\`} aria-hidden="true"></span>{#if !compact}<span>Coast</span>{/if}</span>', `<span class="brand">
    {#if compact}<Label scale={size >= 26 ? 'large' : 'regular'} icon="coast" />
    {:else}<Label scale={size >= 26 ? 'large' : 'regular'} icon="coast" text="Coast" />{/if}
  </span>`);
    section('  .brand-mark {', '</style>', '  .brand{display:inline-flex;color:var(--ink)}\n');
  } else if (file.endsWith('/components/TextLink.svelte')) {
    edit("  import Icon from './Icon.svelte';", "  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';");
    edit('{#snippet content()}<span>{text}</span><Icon name="right" size={12}/>{/snippet}',
      '{#snippet content()}<Label scale="small" {text} icon="right" iconPosition="trailing" />{/snippet}');
    section('  <a class="chevron-link"', '\n{:else}', '  <Label scale="small" {href} {text} linkLabel={label} {external} {onclick}/>');
    section('  a, button {', '</style>', `  button {
    display:inline-flex;align-items:center;max-width:100%;min-width:0;vertical-align:bottom;
    color:inherit;padding:0;border:0;background:transparent
  }
`);
  } else if (file.endsWith('/components/PersistentPlayer.svelte')) {
    section('  .controls :global(.icon-button) {','  .postplay {','');
    edit('<Button size="icon"\n', '<Button actionSize="small" size="icon"\n');
    edit('<Button size="icon" icon="fullscreen"', '<Button actionSize="small" size="icon" icon="fullscreen"');
    edit('<Button menu label=', '<Button actionSize="small" menu label=');
  } else if (file.endsWith('/components/PlaybackTimeline.svelte')) {
    edit('transform: scale(1.08);', 'transform: scale(var(--action-hover-scale));');
    edit('transition: transform var(--fast) var(--ease);', 'transition: transform var(--action-scale-motion);');
    edit('outline: 2px solid var(--accent); outline-offset: 4px;', 'outline: var(--focus-ring); outline-offset: var(--focus-outset);');
  } else if (file.endsWith('/settings/SeasonalEffectsSettings.svelte')) {
    edit(/<script[^>]*>/g, match=>match+'\n  import FieldRangeValue from "/docs/audits/2026-12-14-ui/FieldRangeValue.svelte";');
    edit(`<input type="range" aria-label={label} aria-valuetext={mix[field] + '%'} min="0" {max} {step} {disabled}`, `<FieldRangeValue {label} valueText={mix[field] + '%'} min="0" {max} {step} {disabled}`);
    edit('oninput={event => setMix({ [field]: event.currentTarget.valueAsNumber })}', 'onvalue={value => setMix({ [field]: Number(value) })}');
    section('  .settings-control :global(label.menu-row:has(input[type="range"])) {', '</style>', '');
  } else if (file.endsWith('/components/SubtitleMenu.svelte')) {
    edit('<Button menu label="Subtitles"', '<Button actionSize="small" menu label="Subtitles"');
  } else if (file.endsWith('/ui-preview/SocialExamples.svelte')) {
    edit("if (menuFixture || selected === 'FriendsPanel' && scenario === 'active-party')",
      "if (menuFixture || ['FriendsPanel','NotificationInbox','StreamsPanel'].includes(selected))");
    edit('{#if !menuFixture}<Button onclick={() => open = true}>Open', '{#if !menuFixture && !open}<Button onclick={() => open = true}>Open');
  } else if (file.endsWith('/components/NotificationInbox.svelte')) {
    edit('<Button emphasis="subtle"', '<Button actionSize="small" finish="clear"');
    edit(' .notice-content :global(.button){padding-inline:8px;}', '');
  } else if (file.endsWith('/components/Toast.svelte')) {
    edit('<Button ', '<Button actionSize="small" finish="clear" ');
    section('  .toast.glass :global(.toast-action) {','  .toast-persistent {',
      '  .toast :global(.toast-dismiss) { flex:none; position:relative; }\n');
    edit("  @media (pointer: coarse) {\n    .toast :global(.toast-dismiss)::before { content: ''; position: absolute; inset: -10px; }\n  }", '');
    edit('    --media-surface-hover-scale: 1.12;', '');
    edit('.toast-avatar:is(:hover, :focus-visible) :global(.avatar),', '.toast-avatar:is(:hover, :focus-visible) :global(.avatar) { transform:scale(var(--action-hover-scale)); }');
    edit('transform: scale(var(--media-surface-hover-scale));','--surface-zoom:var(--media-card-hover-scale);');
    edit('transition: transform var(--fast) var(--ease);', 'transition: transform var(--action-scale-motion);');
    edit('transition: border-width var(--fast), opacity var(--fast);', 'transition: border-width var(--action-feedback), opacity var(--action-feedback);');
  } else if (file.endsWith('/components/Dialog.svelte')) {
    edit("  import Button from './Button.svelte';", `  import Button from './Button.svelte';
  import FormActions from './FormActions.svelte';
  import Label from '/docs/audits/2026-12-14-ui/Label.svelte';`);
    // Let Escape and the close button update the binding in the same turn.
    // A queued native close event can otherwise swallow an immediate reopen.
    edit('if (!onrequestclose || event.target', 'if ((!framedDialog && !onrequestclose) || event.target');
    edit('  const hostId = $props.id();', `  const hostId = $props.id();
  const framedDialog=$derived(!popover&&!unframed&&!expanding&&!edgeToEdge);`);
    edit('class:solid-surface={!popover}\n  class:glass={popover}', `data-coast-dialog={framedDialog?(wide?'wide':'standard'):undefined}
  class:solid-surface={!popover&&!framedDialog}
  class:glass={popover||framedDialog}`);
    edit("variant:'glassDark',enabled:popover", "variant:'glassDark',enabled:popover||framedDialog");
    edit("role={popover ? 'dialog' : undefined}\n  aria-label={title}", `role={popover?'dialog':framedDialog&&alert?'alertdialog':undefined}
  aria-label={!framedDialog||heading?title:undefined}
  aria-labelledby={framedDialog&&!heading?hostId+'-title':undefined}
  aria-describedby={framedDialog&&message?hostId+'-message':undefined}`);
    edit('{#if heading}{@render heading()}{:else}<div class="spread heading">', `{#if heading}{@render heading()}
  {:else if framedDialog||popover}<div class="review-dialog-heading">
    <h2 id={hostId+'-title'}><Label scale="heading" text={title}/></h2>
    {#if !alert||!footer&&!actions?.length}<Button ownedButton actionSize="small" finish="clear" iconShape="circle" icon="close" label="Close dialog" onclick={requestClose}/>{/if}
  </div>
  {:else}<div class="spread heading">`);
    edit('{#if message}<div class="stack">', `{#if message&&framedDialog}<p id={hostId+'-message'} class="review-dialog-message">{message}</p>
  {:else if message}<div class="stack">`);
    edit('  {:else}{@render dialogHeading()}{@render dialogContent()}{@render footer?.()}{/if}', `  {:else if framedDialog}
    <header data-coast-dialog-heading>{@render dialogHeading()}</header>
    <div data-coast-dialog-body>{@render dialogContent()}</div>
    {#if footer||actions?.length}
      <footer data-coast-dialog-footer>
        {#if actions?.length}<FormActions>{#each actions as action}<Button {...action} ownedButton finish={alert?'glass':action.finish}/>{/each}</FormActions>{/if}
        {@render footer?.()}
      </footer>
    {/if}
  {:else}{@render dialogHeading()}{@render dialogContent()}{@render footer?.()}{/if}`);
  } else if (file.endsWith('/components/Toggle.svelte')) {
    return readFileSync(new URL('./FieldToggle.svelte',import.meta.url),'utf8');
  } else if (file.endsWith('/components/Field.svelte')) {
    // The old flat call shape stays a bridge for app specimens. New code composes Field and FieldItem.
    return readFileSync(new URL('./FieldCompatibility.svelte',import.meta.url),'utf8');
  } else if (file.endsWith('/components/InlineField.svelte')) {
    edit("import Icon, { type IconName } from './Icon.svelte';", "import type { IconName } from './Icon.svelte';");
    edit('{label} {hideLabel} {validation} {requirements}>\n  {#if icon}<Icon name={icon} />{/if}', '{label} {icon} {hideLabel} {validation} {requirements}>');
  } else if (file.endsWith('/components/AccountFields.svelte')) {
    edit("import InlineField from './InlineField.svelte';", '');
    edit('<InlineField ', '<Field class="menu-row" hideLabel ');
    edit('</InlineField>', '</Field>');
  } else if (file.endsWith('/trakt/AccessFields.svelte')) {
    edit('<Button menu ', '<Button actionSize="small" menu ');
  } else if (file.endsWith('/editor/PreviewSelect.svelte')) {
    edit("  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';", "  import type { Snippet } from 'svelte';\n  import '/docs/audits/2026-12-14-ui/field-reveal.css';");
    edit('let { label, options, value', 'let { renderSurface, replacedBy, busy, emptyLabel = "None", label, options, value');
    edit('    options: readonly Option[];', '    renderSurface?: Snippet<[Snippet, boolean?]>; replacedBy?: Snippet; busy?: boolean; emptyLabel?: string;\n    options: readonly Option[];');
    edit('      <AuthSurface resizable>', '      {#snippet pickerRows()}\n      {#if replacedBy}{@render replacedBy()}{:else}');
    edit('      </AuthSurface>', '      {/if}\n      {/snippet}\n      {#if renderSurface}{@render renderSurface(pickerRows, !replacedBy)}{:else}{@render pickerRows()}{/if}');
    edit("  import Button from '#lib/ui/components/Button.svelte';", "  import FieldItem from '/docs/audits/2026-12-14-ui/FieldItem.svelte';\n  import FieldResetActions from '/docs/audits/2026-12-14-ui/FieldResetActions.svelte';\n  import {commitFieldPointer} from '/docs/audits/2026-12-14-ui/field-pointer-exit.ts';");
    edit('let trigger: HTMLButtonElement;', 'let trigger: HTMLDivElement;');
    edit(/trigger\.focus\(/g, "trigger.querySelector('button')?.focus(");
    edit('const current = event.currentTarget as HTMLButtonElement;', "const current = (event.target as Element).closest('button');");
    edit('rows.indexOf(current)', 'current ? rows.indexOf(current) : -1');
    edit('open = false;', 'dismiss();');
    edit('if (disabled) { dismiss(); return; }', 'if (disabled) { dismiss(true); return; }');
    edit('if (bounds.bottom <= viewport.top || bounds.top >= viewport.bottom) {\n          dismiss();', 'if (bounds.bottom <= viewport.top || bounds.top >= viewport.bottom) {\n          dismiss(true);');
    edit('  let open = $state(false);', `  let open = $state(false);
  let closing = $state(false);
  const presented = $derived(open || closing);
  let motionRun = 0;
  let reversing: Animation[] = [];
  let layoutValue = $state<Value>();
  const layoutIndex = $derived(options.findIndex(option => option.id === (presented ? layoutValue : value)));
  function openingAnimations() {
    return panel?.getAnimations({subtree:true}).filter(animation =>
      animation instanceof CSSAnimation && /picker-(glass-reveal|choices-in)$/.test(animation.animationName)) ?? [];
  }
  function dismiss(immediate = false) {
    if (!open && !closing) return;
    if (closing && !immediate) return;
    const run = ++motionRun;
    reversing = immediate || !revealed ? [] : openingAnimations().filter(animation =>
      typeof animation.currentTime === 'number' && animation.currentTime > 0);
    closing = reversing.length > 0;
    open = false;
    if (!closing) return;
    for (const animation of reversing) animation.reverse();
    void Promise.allSettled(reversing.map(animation => animation.finished)).then(() => {
      if (run === motionRun) {
        closing = false;
        reversing = [];
      }
    });
  }`);
    edit('Math.max(0, selectedIndex)', 'Math.max(0, layoutIndex)');
    edit('options.slice(selectedIndex + 1)', 'options.slice(layoutIndex + 1)');
    edit('    open;\n    if (panel)', '    presented;\n    if (panel)');
    edit("if (open && !panel.matches(':popover-open'))", "if (presented && !panel.matches(':popover-open'))");
    edit("else if (!open && panel.matches(':popover-open'))", "else if (!presented && panel.matches(':popover-open'))");
    edit('  async function expand() {\n    onopen?.();', `  async function expand() {
    if (closing) {
      ++motionRun;
      open = true;
      closing = false;
      for (const animation of reversing) animation.reverse();
      reversing = [];
      return;
    }
    onopen?.();
    layoutValue = value;`);
    edit('</script>', '  $effect(() => { if (replacedBy || disabled) dismiss(true); });\n</script>');
    edit('class:expanded={open} bind:this={anchor}', 'class:expanded={presented} bind:this={anchor}');
    edit('popover={topLayer && open ?', 'popover={topLayer && presented ?');
    for (const prop of ['--above','--below','top','left','width','height'])edit('style:'+prop+'={open ?', 'style:'+prop+'={presented ?');
    edit('{#if open && !pinned}{@render optionRows', '{#if presented && !pinned}{@render optionRows');
    edit('hidden={!open || !options.length}', 'hidden={!presented || !options.length}');
    edit('{#if open}{@render optionRows(options)}', '{#if presented}{@render optionRows(options)}');
    edit('{:else if open}\n            {@render optionRows', '{:else if presented}\n            {@render optionRows');
    edit('row === trigger','trigger.contains(row)');
    edit('function select(next: Value) {\n    if (next !== value)', 'function select(next: Value,pointer=false) {\n    const changed=next!==value;\n    if (changed)');
    edit('    close();\n  }\n\n  function reset()', '    close();\n    if(changed)commitFieldPointer(trigger,pointer);\n  }\n\n  function reset(event?:MouseEvent)');
    edit('    select(defaultValue);', '    select(defaultValue,Boolean(event?.detail));');
    section('          <button type="button" class="menu-row current"', '          {#if valueEditor}', `          <FieldItem bind:pickerRow={trigger} {label} {disabled} {busy}
            icon={icon ?? (selected?.logo || selected?.thumbnail ? undefined : selected?.icon ?? 'list')}
            describedBy={hint ? id+'-hint' : undefined}
            picker={{value:selected?.label??emptyLabel,controls:id+'-choices',open,presentation,
              image:!icon&&(selected?.logo||selected?.thumbnail)?{src:selected.logo||selected.thumbnail!}:undefined,
              onactivate:()=>open?dismiss():expand(),onkeydown:navigate}}/>
`);
    section('  .expanded .current {','  .options {','');
    edit('.current { min-inline-size:0; block-size:var(--editor-row-height); min-block-size:var(--editor-row-height); }','');
    edit('.field-label { flex:1; min-inline-size:0; }','');
    edit('.field-value { max-inline-size:50%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }','');
    edit('.chevron { display:inline-flex; flex:none; transition:transform var(--motion) var(--ease); }','');
    edit('.chevron.expanded { transform:rotate(90deg); }','');
    section('  .option-copy {','  .options {','');
    edit('.select-field { --field-content-height:', '.select-field { --editor-row-height:var(--field-item-height); --field-content-height:');
    edit('class="select-field editor-row-layout" class:editable={!!valueEditor}', 'class="select-field editor-row-layout" class:bare={!renderSurface} class:preview-content={!!replacedBy} class:editable={!!valueEditor}');
    edit('{#if hint}<span', '{#if hint && !replacedBy}<span');
    section('  {#if selectionChanged}', '</div>\n\n<style>', `  {#if !presented && !replacedBy && (selectionChanged || valueChanged)}
    <FieldResetActions actions={[
      ...(selectionChanged ? [{key:'selection',label:'Reset '+label+' to default',run:reset}] : []),
      ...(valueChanged ? [{key:'value',label:'Reset '+label+' value to default',run:resetValue,row:1}] : [])
    ]}/>
  {/if}
`);
    section('  .reset-action {','  .select-anchor {',`  .preview-content, .preview-content > .select-anchor, .preview-content .select-panel {display:contents}
  .select-field.bare { --editor-menu-frame:0px; --menu-frame-inset:0px; --menu-inset:var(--space-text); }
`);
    edit('class:revealed={open && revealed}', 'class:measuring={presented && !revealed} class:revealed={presented && revealed} class:closing');
    edit('<span class="menu-label">{option.group}', '<span class="menu-label" data-field-choice>{option.group}');
    section('{#snippet optionVisual(', '{#snippet optionRows(', '');
    section('    <!-- Keep focus inside the picker', '  {/each}', `    <FieldItem label={option.label} icon={option.icon} note={pinned&&option.id===value?'Selected':undefined} choice={{
      selected:option.id===value, inactive:closing, detail:option.detail,
      scale:option.textSize==='large'?'large':option.textSize==='medium'?'regular':'small',
      image:option.logo?{src:option.logo,kind:'logo'}:option.thumbnail?{src:option.thumbnail,kind:'thumbnail'}:undefined,
      alignVisuals:hasVisuals, onselect:event=>select(option.id,event.detail>0), onkeydown:navigate
    }}/>
`);
    section('  .select-panel[popover]:not(.revealed)', '  .options {', `  /* Keep the parent unfiltered while opening so the trigger keeps its backdrop. */
  .select-panel.measuring :is(:global([data-field-choice]), .choice-list) { visibility:hidden; }
  .select-panel.closing :is(:global([data-field-choice]), .choice-list) { pointer-events:none; }
  @media (prefers-reduced-motion:no-preference) {
    .select-panel.revealed {
      --picker-open-duration:var(--field-reveal-duration);
      --picker-open-ease:var(--field-reveal-ease);
      --picker-choice-travel:var(--field-reveal-travel);
    }
    .select-panel.revealed :global(.field-glass-plate) {
      animation:picker-glass-reveal var(--picker-open-duration) var(--picker-open-ease) both;
    }
    .select-panel.revealed :global([data-field-choice]) {
      --picker-choice-start:var(--picker-choice-travel);
      animation:picker-choices-in calc(var(--picker-open-duration) * .85) var(--picker-open-ease) calc(var(--picker-open-duration) * .15) both;
    }
    .select-panel.revealed :is(:global(.current) ~ :global([data-field-choice]), .options:not(.opens-above) .choice-list :global([data-field-choice])) {
      --picker-choice-start:calc(-1 * var(--picker-choice-travel));
    }
  }
  @keyframes picker-glass-reveal {
    /* Animate the glass geometry itself. The separate row keeps its layout and
       backdrop, and the resizable plate does not rebuild SVG optics per frame. */
    from { inset-block:var(--above) var(--below); }
    to { inset-block:0; }
  }
  @keyframes picker-choices-in {
    from { opacity:0; translate:0 var(--picker-choice-start); }
    to { opacity:1; translate:0 0; }
  }
`);
  } else if (file.endsWith('/editor/PreviewValueInput.svelte')) {
    edit("  import InlineField from '#lib/ui/components/Field.svelte';", "  import FieldItem from '/docs/audits/2026-12-14-ui/FieldItem.svelte';");
    edit("  import Icon from '#lib/ui/components/Icon.svelte';","  // Field Item owns label and input geometry.");
    edit('  let input: HTMLInputElement;', '  let host: HTMLDivElement;');
    edit('<div class="value-control">','<div class="value-control" bind:this={host}>');
    section('  <InlineField ', '  {#if resettable', `  <FieldItem {label} icon="list" hideLabel control={{kind:'text',value,placeholder,inputmode,maxLength:200,onfocus,onvalue:update}}/>
`);
    edit('  .value-control > :global(label.menu-row) { min-block-size:var(--editor-row-height); }','');
    edit('input.focus({ preventScroll: true })', "host.querySelector('input')?.focus({ preventScroll: true })");
  } else if (file.endsWith('/components/MediaCard.svelte')) {
    // The artwork cutouts must follow the exact same scale as the buttons.
    section('    --card-control-hover-scale:', '    display:flex;', '');
    edit('    --metric-spacing:6px;', '');
    edit('    --artwork-badge-radius:calc(var(--leading-card-metric) / 2 + var(--metric-spacing));', '');
    edit('    --card-primary-size: 58px;', '');
    edit('  .art.banner { --card-primary-size: 44px; }', '');
    edit('var(--card-hover-duration) var(--card-elastic-easing)', 'var(--action-scale-motion)');
    edit('var(--card-control-hover-scale)', 'var(--action-hover-scale)');
    edit('transform var(--card-hover-duration) ease-out', '--surface-zoom var(--action-scale-motion)');
    // Scope the mask to the actual shared Button, including link-based Play.
    section('    .art.custom-artwork:has(.play:', '    .artwork-friends :global(a) {', '');
    // The optional context menu needs the same card-sized coordinate space.
    edit('      <div class="card-menu sampled-menu">','      <div class="artwork-overlays"><div class="card-menu sampled-menu">');
    edit('          {@render cornerMenu()}\n        </Button>\n      </div>', '          {@render cornerMenu()}\n        </Button>\n      </div></div>');
    edit(/var\(--fast\)(?! var\(--ease\))/g,'var(--action-feedback)');
    section('    <a class="play glass icon-button"', '      onclick={event => { if (preview)', `    <Button actionSize="large" glyph finish="glass" class="play" {href} label={\`\${primaryLabel} \${item.title}\`}
`);
    section('    </a>\n  {:else}\n  <button\n    type="button"\n    class="play glass icon-button"', '={primaryActionLabel', `    </Button>
  {:else}
    <Button actionSize="large" glyph finish="glass" class="play" label`);
    edit('aria-haspopup={primaryMenu ?', 'popup={primaryMenu ?');
    edit('>{@render primaryIcon()}</button>', '>{@render primaryIcon()}</Button>');
    section('    <button\n      type="button"\n      class="icon-button glass"', '      onclick={(event) => {', `    <Button actionSize="badge" finish="glass" class="card-menu-pill" icon="more" label={\`Actions for \${item.title}\`} popup="menu"
`);
    edit('}}><Icon name="more" size={18} /></button\n    >', '}} />');
    edit('<Button menu bind:this={cornerMenuButton}', '<Button actionSize="badge" menu bind:this={cornerMenuButton}');
    // Use the editor’s existing field-to-icon mapping for every metadata slot.
    const editor = readFileSync(new URL('../../../src/lib/ui/cards/editor/CardLayoutEditor.svelte',import.meta.url),'utf8');
    const icons = editor.match(/const fieldIcons:[^=]+= (\{[^}]+\});/)[1];
    edit("import { liquidGlass } from '#lib/ui/materials/glass.js';", 'const badgeIcons = '+icons+' as const;');
    edit(`<span class="slot-badge glass" use:liquidGlass={{ variant: 'clear' }} title={text}>{text}</span>`,
      `<Button static actionSize="badge" class="slot-badge" icon={badgeIcons[field]} glyph={false} title={text}>
                      <span class="badge-value">{text}</span>
                    </Button>`);
    // Let short badges give unused space to the opposite corner.
    edit('{#each cardBadgeCorners as { id } (id)}', `{#each ['top','bottom'] as edge}
          <div class="badge-row" data-edge={edge}>
          {#each cardBadgeCorners.filter(corner=>corner.id.startsWith(edge)) as { id } (id)}`);
    edit('          {/each}\n        {/if}\n      </div>\n    {/if}\n    {#if !selection && primaryMenu',
      '          {/each}\n          </div>\n          {/each}\n        {/if}\n      </div>\n    {/if}\n    {#if !selection && primaryMenu');
    section('  .badge-corner {','  .artwork-badge, .artwork-friends', '');
    edit('<div class="artwork-friends">{@render friendHeads()}</div>', `<div class="artwork-badge">
                  {#if artwork}{@render artworkSample(artwork)}{/if}
                  {@render friendHeads()}
                </div>`);
    edit('compact size={26}', 'compact badge');
    section('    .artwork-friends :global(a) {','  }\n  @media (prefers-reduced-motion: reduce)', '');
  } else if (file.endsWith('/components/SocialControls.svelte')) {
    edit("import Avatar from './Avatar.svelte';", "import Avatar from './Avatar.svelte';\n import Button from './Button.svelte';");
    edit('compact = false,','compact = false, badge = false,');
    edit('compact?: boolean;', 'compact?: boolean; badge?: boolean;');
    edit('{#if href}<a class="friend-heads"', `{#if badge}
 <Button actionSize="badge" class="friend-badge" {href} static={!href} label={href ? label : undefined}>
   <span class="friend-heads compact">{@render heads()}</span>
 </Button>
{:else if href}<a class="friend-heads"`);
  } else if (file.endsWith('/components/DetailCard.svelte')) {
    edit('<Button menu material="clear"', '<Button actionSize="badge" menu material="clear"');
  } else if (file.endsWith('/MediaCardMetric.svelte')) {
    edit("  import { artworkShimmerColour } from '../artwork-colour';", "  import Button from '#lib/ui/components/Button.svelte';");
    edit("  import { liquidGlass } from '../materials/glass';", "");
    edit("  import { observeVisibility } from '../visibility';", "");
    section('  const filterId =', '  const text =', "  const shimmer = $derived(kind === 'match' && value >= 80);\n");
    edit('const colourSources = $derived(animateShimmer && artwork ? [artwork] : []);', 'const colourSources = $derived(shimmer && artwork ? [artwork] : []);');
    section('<svelte:element this=', '  <span class="metric-content">', `<Button actionSize="badge" finish="glass" static={!onclick} class="card-metric" {label} {popup} {onclick}
  {shimmer} shimmerArtwork={colourSources} busyColor="color-mix(in oklab, var(--artwork-shimmer-colour, var(--rating)) 75%, var(--white))">
`);
    edit('</svelte:element>', '</Button>');
    edit("size={kind === 'rating' ? 14 : 19.3} filled", 'scale="badge" filled');
    section('  .shimmer-definition {', '  .card-metric {', '');
    section('  @media (prefers-reduced-motion: no-preference)', '  .metric-icon {', '');
  } else if (file.endsWith('/auth/ui/ProfilePicker.svelte')) {
    section('    --media-card-hover-scale:', '    gap: clamp(', '');
    section('  .profile-grid li :global(.media-card) {','  .profile-name {','');
    edit("import { cubicOut } from 'svelte/easing';", sharedMotion);
    section('  function timing(duration: number)', '  function move(', '');
    edit('duration: timing(280), easing: cubicOut,', '...motion(),');
    edit('fade(node, { duration: timing(180) })', "fade(node, motion('--fast'))");
    edit('        <MediaCard item=', '        <a class="profile-target" href={profileHref}>\n        <MediaCard item=');
    edit('image, href: profileHref', 'image, href: null');
    edit('<a class="profile-name" href={profileHref}>', '<span class="profile-name">');
    edit('</span>{/if}</a>', '</span>{/if}</span>');
    edit('      </li>', '        </a>\n      </li>');
    edit('  .profile-name {', '  .profile-target { display:grid;gap:var(--auth-action-gap);color:inherit;text-decoration:none }\n  .profile-name {');
  } else if (file.endsWith('/work-menu/ReadingCommands.svelte')) {
    edit("  import FormActions", `  import AuthSurface from '#lib/auth/ui/AuthSurface.svelte';
  import FormActions`);
    section('      <Field label="Reading state"', '      <Field label="Current page"', `      <Field topLayer label="Reading state" bind:value={readingState}
        options={readingStates.map(id => ({id,label:displayLabel(id)}))}/>
      <AuthSurface>
`);
    edit('<Field label="', '<Field class="menu-row" label="');
    section('      <p class="small quiet">Completing', '    {:else if form', `      </AuthSurface>
      <p class="small quiet">Choose Completed when you finish.</p>
`);
    edit('    <FormActions>\n      <Button disabled={mutation.busy} onclick={() => { form = null; }}>Cancel</Button>', '    <FormActions cancel={() => { form = null; }} cancelDisabled={mutation.busy}>');
    edit('<Button type="submit"', '<Button actionSize="small" type="submit"');
  } else if (file.endsWith('/onboarding/Services.svelte')) {
    edit('  <section aria-label="Trakt">', `  <section aria-label="Trakt">
    {#if !data.traktLinked}
      <p class="settings-field-help">Imports {Object.entries(sync.import).filter(([,enabled])=>enabled).map(([name])=>name).join(', ') || 'nothing'}.
        {Object.values(sync.export).some(Boolean) ? 'Exports are enabled.' : 'Exports are off.'}</p>
    {/if}`);
  } else if (file.endsWith('/components/ConnectionCard.svelte')) {
    for (const text of ['Save import preference','Save import preferences','Save tracking preference','Save watch removal preference','Save live activity preference','Save sync preferences']) {
      const end = code.indexOf('>'+text+'</Button');
      const start = code.lastIndexOf('<Button',end);
      if (start < 0 || end < 0) throw Error('Missing connection action '+text);
      const original = code.slice(start,end+text.length+1);
      edit(original, original.replace('<Button','<Button actionSize="small" label="'+text+'"').replace('>'+text,'>Save'));
    }
    // Keep each original mutation handler and binding. Move its button beside the switch.
    edit(/(<SettingsSwitch descriptionBelow [^>]*?\/>|<SettingsSwitch [^>]*?descriptionBelow[^>]*?\/>)\s*<div>\s*(<Button actionSize="small" label="Save [\s\S]*?<\/Button\s*>)\s*<\/div>/g,
      '<div class="connection-preference">$1$2</div>');
    edit('<script lang="ts">', '<script lang="ts">\n  import FormActions from "./FormActions.svelte";');
    edit('    <div class="row">\n      <Button\n        danger', `    <FormActions cancel={() => disconnect = false} cancelLabel="Keep connected" cancelDisabled={busy}>
      <Button actionSize="small"
        danger`);
    edit('><Button  onclick={() => (disconnect = false)}>Keep connected</Button>\n    </div>', '>\n    </FormActions>');
  } else if (file.endsWith('/components/WorkMenu.svelte')) {
    edit('<script lang="ts">', '<script lang="ts">\n  import FormActions from "./FormActions.svelte";');
    section('        <Button disabled={entryOperation.busy} onclick={() => { removal', '      {/snippet}', `        <FormActions cancel={() => removal = undefined} cancelDisabled={entryOperation.busy}>
          <Button actionSize="small" danger disabled={entryOperation.busy} onclick={removeEntry}>Remove entry</Button>
        </FormActions>
`);
  } else if (file.endsWith('/components/JobSchedule.svelte')) {
    section('    <FormActions>\n      <Button type="submit"', '    </FormActions>', `    <FormActions cancel={() => open = false} cancelDisabled={busy}>
      <Button actionSize="small" type="submit" disabled={busy || !dirty}>{busy ? 'Saving…' : 'Save schedule'}</Button>
`);
  } else if (file.endsWith('/components/FormActions.svelte')) {
    edit('children, cancel }: {', 'children, cancel, cancelLabel = "Cancel", cancelDisabled = false }: { cancelLabel?: string; cancelDisabled?: boolean;');
    edit('<div class="row">{@render children()}{#if cancel}<Button emphasis="subtle" onclick={cancel}>Cancel</Button>{/if}</div>',
      `<div class="row form-actions">
  {#if cancel}<Button actionSize="small" finish="clear" disabled={cancelDisabled} onclick={cancel}>{cancelLabel}</Button>{/if}
  {@render children()}
</div>`);
  } else if (file.endsWith('/analytics/ReportView.svelte')) {
    edit('<script lang="ts">', `<script lang="ts">
  import ReviewButton from '#lib/ui/components/Button.svelte';`);
    edit('<button class="button control-subtle" onclick={retry}>Try again</button>', '<ReviewButton actionSize="small" onclick={retry}>Try again</ReviewButton>');
  } else if (file.endsWith('/components/NextEpisodeScreen.svelte')) {
    edit('<script lang="ts">', `<script lang="ts">
  ${sharedMotion}
  import Button from './Button.svelte';`);
    // Keep the overview gesture's timeline separate from control feedback.
    edit('transform 320ms ease-out','--surface-zoom var(--action-scale-motion)');
    edit('.badge-corner,.card-menu,.countdown)){transition:opacity 200ms ease;}', '.badge-corner,.countdown)){transition:opacity var(--action-feedback);}\n    .continuation-cards :global(.card-menu){transition:opacity var(--action-feedback),--card-glass-scale var(--action-scale-motion);}');
    edit('200ms ease', 'var(--action-feedback)');
    edit('reflectProgress=false,200)', "reflectProgress=false,motion('--fast').duration)");
    edit(/  \.skip-item\{[^}]+\}/g,'  :global(.skip-item){position:absolute;inset:0;z-index:4;margin:auto;width:fit-content;height:fit-content;}');
    edit('    .skip-item span{display:none;}', '');
    edit('.next-screen:not(.progress-mode) .skip-item{','.next-screen:not(.progress-mode) :global(.skip-item){');
    edit('<button type="button" class="button skip-item" aria-label="Skip this item"', '<Button actionSize="small" finish="clear" class="skip-item" label="Skip this item"');
    edit('>Skip<span>this item</span></button>', '>Skip this item</Button>');
    edit('<button class="text-link" onclick={onretry}>Retry</button>', '<Button actionSize="small" finish="clear" onclick={onretry}>Retry</Button>');
  } else if (file.endsWith('/planning/+page.svelte')) {
    edit('Use Plan in a title’s menu to schedule it.', 'Open a title’s menu and choose Share → Plan to watch.');
  } else if (file.endsWith('/for-you/+page.svelte')) {
    edit(' style="padding-bottom:90px"', '');
    edit("  import { page }", `  import EmptyState from '#lib/ui/components/EmptyState.svelte';
  import { page }`);
    edit('  {#if section}\n    <Button', `  {#if !section && overview.empty}
    <EmptyState title="No titles here yet" description="Find a title to start tracking.">
      <Button href="/discover">Discover</Button>
    </EmptyState>
  {:else if section}
    <Button`);
  } else if (file.endsWith('/2026-12-14-ui/AppExamples.svelte')) {
    // Report data is supplied by a server-only query in the app.
    edit("value:'1 searches'", "value:'1 search'");
    edit("label:'Submitted searches',value:'0'", "label:'Submitted searches',value:'0',detail:'Daily totals can take longer to update than retained searches.'");
  } else if (file.endsWith('/ui/insights/media.ts')) {
    edit("${episodic?'aired ':''}${unit}", "${episodic?'aired ':''}${total === 1 ? unit.slice(0,-1) : unit}");
  } else if (file.endsWith('/ui-preview/FeatureExamples.svelte')) {
    edit('<span class="badge">Pending approval</span><span class="badge available">Available</span>',
      '<Button static actionSize="badge">Pending approval</Button><Button static actionSize="badge">Available</Button>');
    section('    {#if scenario === \'sizes\'}', "    {:else if scenario === 'focus'}", `    {#if scenario === 'sizes'}<div class="row">
      <Button static actionSize="badge">Badge</Button><Button actionSize="small">Small</Button>
      <Button>Regular</Button><Button actionSize="large" icon="play" label="Play" size="icon"/>
    </div>\n`);
    section("    {:else if scenario === 'surfaces'}", "  {/if}\n</div>", `    {:else if scenario === 'surfaces'}<div class="row"><Button finish="glass">Glass</Button><Button finish="clear">Clear</Button></div>{/if}\n`);
  } else if (file.endsWith('/ui-preview/catalog.ts')) {
    edit("return approvalStatus(entry.id) === 'approved' ? entry.category : entry.category + '-old';", "return entry.category;");
    edit("const entries = specimens.map",`const destinations: Record<string,string> = ${JSON.stringify(destinations)};
    const splits: Record<string,Record<string,string>> = ${JSON.stringify(splits)};
    const categoryChanges = ${JSON.stringify(Object.fromEntries(Object.entries(moves).map(([id,[category]])=>[id,category])))};
    for (const specimen of specimens) {
      const category = categoryChanges[specimen.id];
      if (category) specimen.category = category;
    }
    const entries = specimens.map`);
    edit("id === 'Field' ? 'Field (old)' : ", '');
    edit("const owner = byId.get(placement?.states?.[scenario] ?? placement?.owner ?? specimen.id)!;",`const origin = placement?.states?.[scenario] ?? placement?.owner ?? specimen.id;
    const owner = byId.get(splits[origin]?.[scenario] ?? destinations[origin] ?? origin)!;`);
    edit('reference:specimen.id, scenario,','reference:specimen.id, scenario, origin, title:specimen.title,');
    edit('reference:string; scenario:string','reference:string; scenario:string; origin:string; title:string');
    edit('export const referenceEntries =',`for (const entry of entries)
      entry.states.sort((a,b)=>Number(a.reference!==entry.id)-Number(b.reference!==entry.id));
    export const referenceEntries =`);
    edit('const owner = byId.get(ownerId);','const owner = byId.get((requested && splits[ownerId]?.[requested]) || destinations[ownerId] || ownerId);');
  } else if (file.endsWith('/ui-preview/item-controls.ts')) {
    edit('return recipe(state.reference)?.title ?? entry.title;', 'return state.title;');
    edit("if (group.id!=='Standard' && group.options.length===1)", "if (group.id!=='Standard' && group.options.length===1 && !entry.states.some(s=>s.title===group.id && s.origin!==entry.id))");
  } else if (file.endsWith('/ui-preview/VariantControls.svelte')) {
    section('  {#if groups.length>1}', '  <ControlChoice label={group.id', '');
    edit('{#if hasSidebar}',`{#if groups.length>1}<ControlChoice label="Preview" options={groups} value={group.id}
    onchange={id=>onchange(groups.find(item=>item.id===id)!.options[0].id)}/>{/if}
{#if hasSidebar && group.id==='Standard'}`);
  } else if (file.endsWith('/ui-preview/ComponentSpecimen.svelte')) {
    edit('contracts[selected].path', "contracts[selected==='ProgressBar'?'OperationProgress':selected==='InlineField'?'Field':selected].path");
    edit('  return values;', `  if (name==='InlineField') return {class:'menu-row',hideLabel:true,...values};
  if (name==='ProgressBar') return {passive:true,label:values.label??'Playback progress',total:1,processed:values.progress};
  return values;`);
  } else if (file.endsWith('/ui-preview/ComponentPlayground.svelte')) {
    // Keep editing, configuration export and events bound to the displayed example.
    edit('const preset = $derived(contracts[name] ? variantProps(name,variant) : undefined);',`const subject = $derived(variant===standard ? name : selected.reference);
  const preset = $derived(contracts[subject] ? variantProps(subject,variant===standard ? standard : selected.scenario) : undefined);`);
    edit('const contract=contracts[name]', 'const contract=contracts[subject]');
    edit('component:name,variant','component:subject,variant');
    for(const fn of ['specimenDefaults','defaultSlot','handlerMode'])edit(fn+'(name',fn+'(subject');
    edit('custom ? name : selected.reference','subject');
    edit('<ItemOptions {name}', '<ItemOptions name={custom?subject:name}');
    edit('<PropEditor {name}', '<PropEditor name={subject}');
    edit("name==='MediaDetailRows'", "subject==='MediaDetailRows'");
    edit("name==='editor.separator'", "subject==='editor.separator'");
    edit("import { referenceEntries", "import { approvalStatus } from './reference';\n  import { referenceEntries");
    edit('<VariantControls {name}',`{#if selected.origin!==name && variant!==standard}<small>{selected.title} · {approvalStatus(selected.origin)}</small>{/if}
    <VariantControls {name}`);
  } else if (file.endsWith('/ui-preview/Browser.svelte')) {
    edit('approval?:ApprovalStatus','approval?:ApprovalStatus;aliases?:string;statuses?:ApprovalStatus[]');
    edit('option.detail ??', "option.aliases ?? ''} ${option.detail ??");
    edit("(option.approval ?? approvalStatus(option.value)) === 'approved' ?", "option.statuses?.length>1 ? 'Mixed' : (option.approval ?? approvalStatus(option.value)) === 'approved' ?");
    edit('  const filtered = $derived(options.filter(option => ', `  import SegmentedControl from '#lib/ui/components/SegmentedControl.svelte';
  let status = $state('all');
  const filtered = $derived(options.filter(option =>
    (title !== 'Browse items' || status === 'all' || (option.statuses ?? [option.approval ?? approvalStatus(option.value)]).includes(status)) && `);
    edit('<AuthSurface><label class="menu-row search">', `{#if title === 'Browse items'}
  <SegmentedControl label="Review status" bind:value={status}
    options={['All','Approved','Unapproved'].map(label=>({label,value:label.toLowerCase()}))}/>
{/if}
<AuthSurface><label class="menu-row search">`);
  } else if (file.endsWith('/ui-preview/ReferenceEditor.svelte')) {
    edit('uses:entry.uses,', `uses:entry.uses,
      aliases:entry.states.map(s=>[s.title,s.reference,s.label].join(' ')).join(' '),
      statuses:[...new Set(entry.states.map(s=>approvalStatus(s.origin)))],`);
    section('          <Button menu label="Old">', '        </Button>\n      </AuthSurface>', '');
  } else if (file.endsWith('/profile/TasteMatch.svelte')) {
    edit('This title and its related tracking were held out when learning your preferences.',
      'The score excludes your activity on this title. Low evidence means Coast has little history to go on.');
  } else if (file.endsWith('/materials/glass.ts')) {
    edit("const variant = options.variant ?? 'clear';", "const variant = options.variant === 'glassDark' && (node.getAttribute('role') === 'menu' || node.hasAttribute('data-coast-dialog')) ? 'glassDark' : 'clear';");
  } else if (file.endsWith('/ui/panels/BrowseSidebar.svelte')) {
    // Use the Settings header grid even when the trailing slot is empty.
    edit('class="settings-frame browse-drawer"', 'class="settings-frame settings-aligned browse-drawer"');
    edit('<header class="settings-chrome">', '<header class="settings-chrome settings-page-controls">');
  } else if (file.endsWith('/settings/SettingsSidebar.svelte')) {
    edit("import { quadOut, sineInOut } from 'svelte/easing';", sharedMotion);
    section('  function reducedMotion()', '  function fadeBackdrop(', '');
    edit(/duration: reducedMotion\(\) \? 0 : (200|300),\s*easing: (quadOut|sineInOut)/g,"...motion('--fast')");
    section('  function settleSidebar(', '      css: (_progress: number, remaining: number)', `  function slideSidebar(_node: Element) {
    const direction = side === 'left' ? -1 : 1;
    return {
      ...motion(),
`);
    edit('in:slideSidebar|global={{ opening: true }}', 'in:slideSidebar|global');
  } else if (file.endsWith('/components/Rating.svelte')) {
    edit('<script lang="ts">','<script lang="ts">\n'+menuFieldImport);
    edit('    value = null,','    value = null, disabled = false,');
    edit('    value?: number | null;','    value?: number | null; disabled?:boolean;');
    edit('if (busy) return;', 'if (busy || disabled) return;');
    edit('  let preview =', '  let hoveredIndex = $state<number | null>(null);\n  let ratingFocus = $state(false);\n  let preview =');
    edit('onpointerleave={() => (preview = null)}', 'use:ratingRowShortcut onpointermove={trackRatingHover} onpointerleave={clearRatingHover} onpointercancel={clearRatingHover}');
    edit('<div class="rating-stars">','{#snippet stars()}');
    edit('    </div>\n    <span class="sr-only"', '    {/snippet}\n    <FieldItem label="Rating" icon="trophy" actionGroup={stars} {busy}/>\n    <span class="sr-only"');
    edit('<script lang="ts">','<script lang="ts">\n  import FieldGroupAction from "/docs/audits/2026-12-14-ui/FieldGroupAction.svelte";');
    const starStart = code.indexOf('        <button\n');
    const starEnd = code.indexOf('        </button>',starStart);
    if(starStart<0||starEnd<0)throw Error('Rating control no longer matches');
    edit(code.slice(starStart,starEnd+'        </button>'.length), `        <FieldGroupAction label={removing && Math.ceil(preview!)===index+1?'Remove rating':(index+1)+' stars'}
          selected={value!==null&&value>index} disabled={busy||disabled}
          star={{dimOutline:value!==null,previewHover:(hoveredIndex!==null||ratingFocus)&&(preview??0)>index,fill:Math.max(0,Math.min(1,(preview??value??0)-index)),
            tone:removing?'remove':preview===null&&value!==null?'selected':'normal',
            score:index+1,halfSelected:value===index+0.5,wholeSelected:value===index+1,
            onhalf:()=>commitRating(index+0.5),
            onhalfFocus:()=>{ratingFocus=true;hoveredIndex=null;preview=index+0.5;},
            onfocus:event=>{
              if(hoveredIndex!==null||!(event.currentTarget as HTMLElement).matches(':focus-visible'))return;
              ratingFocus=true;preview=index+1;
            },onblur:()=>{ratingFocus=false;if(hoveredIndex===null)preview=null;},
            onkeydown:ratingKey}}
          onclick={event=>{
            commitRating(event.detail===0?index+1:Math.max(0.5,pointerRating(event,index)));
          }}/>`);
    section('  .rating-stars {','</style>','');
    edit('    const bounds = (event.currentTarget as HTMLElement).getBoundingClientRect();\n    return index + (event.clientX - bounds.left > bounds.width / 2 ? 1 : 0.5);', `    const button = event.currentTarget as HTMLElement;
    const targetRect = button.getBoundingClientRect();
    const centre = targetRect.left + targetRect.width / 2;
    const offset = (event.clientX - centre) * (getComputedStyle(button).direction === 'rtl' ? -1 : 1);
    // Read the unscaled width so the shared hover motion cannot move this threshold.
    return index + (offset < -button.offsetWidth / 2 ? 0 : offset < 0 ? 0.5 : 1);
  `);
    edit('  function ratingKey(', `  function clearRatingHover() {
    hoveredIndex=null;
    preview=null;
  }
  function ratingAt(event:MouseEvent|PointerEvent,group:HTMLElement) {
    const buttons=[...group.querySelectorAll<HTMLButtonElement>('[data-field-group-control]')];
    let nearest=Infinity, matching:number|null=null;
    for (const [index,button] of buttons.entries()){
      const rect=button.getBoundingClientRect();
      const distance=Math.hypot(event.clientX-(rect.left+rect.width/2), event.clientY-(rect.top+rect.height/2));
      if(distance<nearest){nearest=distance;matching=index;}
    }
    return matching===null?null:{index:matching,score:Math.max(0.5,pointerRating(event,matching,buttons[matching]))};
  }
  function trackRatingHover(event:PointerEvent) {
    if(event.pointerType==='touch'||busy||disabled)return;
    const target=ratingAt(event,event.currentTarget as HTMLElement);
    if(!target)return;
    ratingFocus=false;
    hoveredIndex=target.index;
    preview=target.score;
  }
  function commitRating(score:number) {
    void rate(score===value?null:score);
  }
  function ratingRowShortcut(node:HTMLElement) {
    function click(event:MouseEvent) {
      if(event.defaultPrevented||event.button!==0||!(event.target instanceof Element)
        ||event.target.closest('button'))return;
      const row=node.querySelector('[data-field-action-group]')?.getBoundingClientRect();
      if(!row||event.clientX<row.left||event.clientX>row.right||event.clientY<row.top||event.clientY>row.bottom)return;
      const target=ratingAt(event,node);
      if(target)commitRating(target.score);
    }
    node.addEventListener('click',click);
    return {destroy:()=>node.removeEventListener('click',click)};
  }
  function ratingKey(`);
    section('  function ratingKey(event: KeyboardEvent, index: number)', '  async function rate', `  function ratingKey(event: KeyboardEvent) {
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      event.stopPropagation();
      void rate(null);
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const target=event.currentTarget as HTMLElement;
    const choices=[...target.closest('.menu-rating')!.querySelectorAll<HTMLButtonElement>('[data-rating-choice]:not(:disabled)')];
    const index=choices.indexOf(target as HTMLButtonElement);
    if (index<0) return;
    event.preventDefault();
    event.stopPropagation();
    const forward=(event.key==='ArrowRight')!==(getComputedStyle(target).direction==='rtl');
    hoveredIndex=null;
    const next=choices[Math.max(0,Math.min(choices.length-1,index+(forward?1:-1)))];
    next.focus({preventScroll:true});
  }
`);
    edit('function pointerRating(event: MouseEvent | PointerEvent, index: number)', 'function pointerRating(event: MouseEvent | PointerEvent, index: number, target?:HTMLButtonElement)');
    edit('const button = event.currentTarget as HTMLElement;', 'const button = target ?? (event.currentTarget as HTMLElement);');
  }
  if (/\/(MediaCard|DetailCard|ReviewCard|AchievementCard)\.svelte$/.test(file)) {
    edit(/transform:\s*scale\(var\(--media-card-hover-scale,\s*1\.03\)\)/g, '--surface-zoom:var(--media-card-hover-scale)');
  }
  code = migrateFieldRows(migrateApprovedConsumers(code,file),file);
  if (code !== source) return code;
}
