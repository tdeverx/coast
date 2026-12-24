<script lang="ts">
  import {
    GlassActionSheet, GlassActionSheetAction, GlassActionSheetDescription, GlassActionSheetPopup,
    GlassActionSheetTitle, GlassActionSheetTrigger, GlassCallout, GlassContextMenu, GlassContextMenuTrigger,
    GlassDialog, GlassDialogActions, GlassDialogAction, GlassDialogClose, GlassDialogDescription,
    GlassDialogPopup, GlassDialogTitle, GlassDialogTrigger, GlassMenu, GlassMenuActions, GlassMenuHeading,
    GlassMenuItem, GlassMenuPopup, GlassMenuSeparator, GlassMenuSubmenu, GlassMenuSubmenuPopup, GlassMenuSubmenuTrigger,
    GlassMenuTrigger, GlassPopover, GlassPopoverClose, GlassPopoverPopup, GlassPopoverTitle, GlassPopoverTrigger,
    GlassSelect, GlassSelectGroup, GlassSelectLabel, GlassSelectOption, GlassSelectPopup, GlassSelectSeparator, GlassSelectTrigger,
  } from './index';
  let activity = $state('Pick an overlay to try its interactions.');
  let pinned = $state(false);
  let selected = $state<string | null>('regular');
  let anchor = $state<HTMLSpanElement>();
  let presentation = $state<'side' | 'stack'>('side');
  let popoverSide = $state<'auto' | 'top' | 'bottom' | 'left' | 'right'>('auto');
</script>

<section aria-label="Glass overlays">
  <div class="heading">
    <p>runtime references</p>
    <h2>Floating panels</h2>
    <p class="hint">Try focus, typeahead, keyboard dismissal and the floating glass.</p>
  </div>
  <div class="grid">
    <article>
      <h3>Menu and submenu</h3>
      <label class="layout">Submenu
        <select bind:value={presentation}>
          <option value="side">Side panel</option><option value="stack">Stacked</option>
        </select>
      </label>
      <GlassMenu>
        <GlassMenuTrigger>Library actions</GlassMenuTrigger>
        <GlassMenuPopup aria-label="Library actions">
          <GlassMenuActions>
            <GlassMenuItem icon="＋" onSelect={() => activity = 'Added to your list.'}>Add</GlassMenuItem>
            <GlassMenuItem icon="↗" onSelect={() => activity = 'Copied a share link.'}>Share</GlassMenuItem>
          </GlassMenuActions>
          <GlassMenuSeparator />
          <GlassMenuHeading>Collection</GlassMenuHeading>
          <GlassMenuItem icon="⌁" checked={pinned} role="menuitemcheckbox" closeOnSelect={false}
            onSelect={() => { pinned = !pinned; activity = pinned ? 'Pinned the collection.' : 'Unpinned the collection.'; }}>Pin collection</GlassMenuItem>
          <GlassMenuSubmenu {presentation}>
            <GlassMenuSubmenuTrigger icon="▦">Move to…</GlassMenuSubmenuTrigger>
            <GlassMenuSubmenuPopup aria-label="Move to collection">
              <GlassMenuItem onSelect={() => activity = 'Moved to Watch next.'}>Watch next</GlassMenuItem>
              <GlassMenuItem onSelect={() => activity = 'Moved to Archive.'}>Archive</GlassMenuItem>
            </GlassMenuSubmenuPopup>
          </GlassMenuSubmenu>
          <GlassMenuItem disabled>Download unavailable</GlassMenuItem>
        </GlassMenuPopup>
      </GlassMenu>
    </article>
    <article>
      <h3>Context menu</h3>
      <GlassContextMenu>
        <GlassContextMenuTrigger class="context-target" aria-label="Glass context menu target">Right-click or hold here</GlassContextMenuTrigger>
        <GlassMenuPopup aria-label="Local actions">
          <GlassMenuItem icon="⧉" onSelect={() => activity = 'Duplicated the example.'}>Duplicate</GlassMenuItem>
          <GlassMenuItem icon="−" destructive onSelect={() => activity = 'Removed the example.'}>Remove</GlassMenuItem>
        </GlassMenuPopup>
      </GlassContextMenu>
    </article>
    <article>
      <h3>Select</h3>
      <GlassSelect value={selected} onValueChange={(value) => { selected = value; activity = `Selected ${value}.`; }}>
        <GlassSelectTrigger aria-label="Panel material" />
        <GlassSelectPopup aria-label="Panel material">
          <GlassSelectGroup aria-label="Optical finish">
            <GlassSelectLabel>Optical finish</GlassSelectLabel>
            <GlassSelectOption value="regular" textValue="Regular glass" description="Frosted and tonal">Regular glass</GlassSelectOption>
            <GlassSelectOption value="clear" textValue="Clear glass" description="Sharper refraction">Clear glass</GlassSelectOption>
          </GlassSelectGroup>
          <GlassSelectSeparator />
          <GlassSelectOption value="custom" disabled>Custom unavailable</GlassSelectOption>
        </GlassSelectPopup>
      </GlassSelect>
    </article>
    <article>
      <h3>Dialog</h3>
      <GlassDialog role="alertdialog">
        <GlassDialogTrigger>Show confirmation</GlassDialogTrigger>
        <GlassDialogPopup>
          <GlassDialogTitle>Save this finish?</GlassDialogTitle>
          <GlassDialogDescription>The change is only in this reference preview.</GlassDialogDescription>
          <GlassDialogActions>
            <GlassDialogClose onclick={() => activity = 'Cancelled the change.'}>Cancel</GlassDialogClose>
            <GlassDialogAction variant="primary" onclick={() => activity = 'Saved the example finish.'}>Save</GlassDialogAction>
          </GlassDialogActions>
        </GlassDialogPopup>
      </GlassDialog>
    </article>
    <article>
      <h3>Action sheet</h3>
      <GlassActionSheet>
        <GlassActionSheetTrigger>Change artwork</GlassActionSheetTrigger>
        <GlassActionSheetPopup>
          <GlassActionSheetTitle>Choose artwork</GlassActionSheetTitle>
          <GlassActionSheetDescription>Preview-only actions.</GlassActionSheetDescription>
          <GlassActionSheetAction onclick={() => activity = 'Selected the original artwork.'}>Use original</GlassActionSheetAction>
          <GlassActionSheetAction variant="destructive" onclick={() => activity = 'Cleared the artwork preview.'}>Clear artwork</GlassActionSheetAction>
          <GlassActionSheetAction variant="cancel">Cancel</GlassActionSheetAction>
        </GlassActionSheetPopup>
      </GlassActionSheet>
    </article>
    <article>
      <h3>Popover</h3>
      <GlassPopover>
        <GlassPopoverTrigger>Show details</GlassPopoverTrigger>
        <GlassPopoverPopup side={popoverSide}>
          <GlassPopoverTitle>About this material</GlassPopoverTitle>
          <p class="note">The tip and body use the same refracting glass surface.</p>
          <label class="layout">Placement
            <select bind:value={popoverSide}><option value="auto">Auto</option><option value="top">Above</option><option value="bottom">Below</option><option value="left">Left</option><option value="right">Right</option></select>
          </label>
          <GlassPopoverClose>Done</GlassPopoverClose>
        </GlassPopoverPopup>
      </GlassPopover>
    </article>
  </div>
  <div class="callout-row">
    <span class="point" bind:this={anchor} aria-hidden="true">✦</span>
    <GlassCallout class="callout" pointAt={anchor} tint="#94bed32b">Standalone callout with a fused pointer.</GlassCallout>
  </div>
  <p aria-live="polite" class="result">{activity}</p>
</section>

<style>
  section { color: #f6f7fa; }
  .heading p { margin: 0; color: #a7bac8; }
  .heading h2 { margin: 4px 0; font-size: 31px; letter-spacing: -.04em; }
  .heading p:first-child { text-transform: uppercase; font-size: .75rem; letter-spacing: .13em; }
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); gap: 10px; margin-top: 15px; }
  article { padding: 14px; border: 1px solid rgb(255 255 255 / .12); background: rgb(80 103 126 / .12); border-radius: 16px; }
  h3 { margin: 0 0 10px; font-size: 15px; }
  .layout { display: inline-flex; gap: 6px; margin: 0 0 9px; align-items: center; color: #acbfd0; font-size: 13px; }
  .layout select { border: 1px solid #566479; border-radius: 4px; color: #f2f6fb; background: #273343; }
  article :global(.context-target) { display: grid; place-items: center; padding: 8px; border: 1px dashed #8ca0b8; border-radius: 12px; min-height: 44px; }
  .note { margin: 0; }
  .callout-row { display: flex; align-items: center; gap: 24px; margin-top: 15px; }
  .point { color: #a5e9eb; font-size: 1.3rem; }
  .callout-row :global(.callout) { padding: 12px 15px; }
  .result { margin: 12px 0 0; color: #b5c9dc; }
</style>
