<!-- Line. The bar breaks apart into the whole navigation, on one line, and the page changes under it as you slide. -->
<script lang="ts">
  import Icon from '../../../coastal/elements/Icon.svelte';
  import Text from '../../../coastal/elements/Text.svelte';
  import Shade from '../../../coastal/materials/Shade.svelte';
  import GlassGroup from '../../../coastal/materials/liquid-glass/GlassGroup.svelte';
  import Material from '../../../coastal/materials/liquid-glass/Material.svelte';
  import { drawn } from '../../../coastal/materials/materials';
  import { useBar } from '../brain/bar.svelte';
  import { worlds } from '../brain/library';
  import Card from '../pieces/Card.svelte';
  import Field from '../pieces/Field.svelte';
  import Page from '../pieces/Page.svelte';
  import Switch from '../pieces/Switch.svelte';
  import { useMotion } from '../pieces/motion.svelte';
  const { arrive, emerge, grows } = useMotion();
  const bar = useBar();
  bar.walk = 'side';
  bar.resting = () => bar.pages(bar.world);
  let drop = $state<HTMLElement>(), wants = $state(false), room = $state(0), row = $state<HTMLElement>();
  const finding = $derived(bar.open && (wants || !!bar.query));
  const world = $derived(worlds.find((entry) => entry.id === bar.world)!);
  grows(() => drop, () => [finding, bar.open, bar.said]);
  $effect(() => { if (!bar.open) wants = false; });

  $effect(() => { bar.button = drop; });
  // A phone has room for three names, so the one you are on stands between its neighbours.
  const shown = $derived.by(() => {
    const pages = bar.pages(bar.world), from = Math.max(0, Math.min(pages.length - 3, pages.findIndex((page) => page.name === bar.at.page) - 1));
    return phone && bar.world === 'universes' ? pages.slice(from, from + 3) : pages;
  });

  const to = (id: string, page = worlds.find((entry) => entry.id === id)!.pages[0].name) => bar.go({ world: id, page });
  bar.steer = (x, y) => {
    if (y) { const at = worlds.findIndex((entry) => entry.id === bar.world); return to(worlds[(at + y + worlds.length) % worlds.length].id); }
    const at = world.pages.findIndex((page) => page.name === bar.at.page);
    to(bar.world, world.pages[(at + x + world.pages.length) % world.pages.length].name);
  };
  // Words where there is room for them, icons where there is not.
  let short = $state(false);
  $effect(() => { room; short = innerWidth < 1024; });
  const phone = $derived(room > 0 && room <= 640);
  $effect(() => { const id = bar.current?.id; if (finding && id && row) document.getElementById(`bar-${id}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); });
</script>

<svelte:window bind:innerWidth={room} />

{#if finding && bar.query.trim()}
  <div class="veil" in:arrive><Material class="bar-veil" options={drawn('blur', 'top')}><Shade edge="top" /></Material></div>
{/if}
<div class="line" class:phone={phone && bar.open} data-bar="">
  <GlassGroup class="bar-line" options={drawn('glass')}>
    <Material bind:element={drop} class="bar-drop" data-find={finding ? '' : undefined} data-open={bar.open ? '' : undefined} options={drawn('glass')}
      role={finding ? undefined : 'button'} tabindex={bar.open ? undefined : 0} aria-label={finding ? undefined : `Search and go. You are in ${bar.here.name}`}
      onclick={() => { if (!bar.open) void bar.show(); else if (!finding) { wants = true; bar.input?.focus(); } }}
      onkeydown={(event: KeyboardEvent) => { if (!bar.open && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); void bar.show(); } }}>
      <Field bare={!finding} />
    </Material>
    {#if bar.open && !finding}
      <div class="drop" transition:emerge><Switch label="Where" value={bar.world} {short} wide={phone} options={worlds.map(({ id, name, icon }) => ({ value: id, label: name, icon }))} onpick={(id) => to(id)} /></div>
      {#if !short}<div class="drop" transition:emerge={{ i: 1 }}>{#key bar.world}<Switch label={world.name} value={bar.at.page} options={bar.pages(bar.world).map((page) => ({ value: page.name, label: page.name, icon: page.icon }))} onpick={(page) => to(bar.world, page)} />{/key}</div>{/if}
    {/if}
  </GlassGroup>
  {#if short && bar.open && !finding}
    <div class="second" in:arrive={{ i: 1 }}>{#key bar.world}<Switch label={world.name} short={bar.world !== 'universes'} wide={phone} value={bar.at.page} options={shown.map((page) => ({ value: page.name, label: page.name, icon: bar.world === 'universes' ? undefined : page.icon }))} onpick={(page) => to(bar.world, page)} />{/key}</div>
  {/if}
</div>

{#if finding && bar.query.trim()}
  <div class="found" data-bar="">
    <div class="cards" id="bar-list" role="listbox" aria-label="Results" bind:this={row}>
      {#each bar.results as item, i (item.id)}<div in:arrive={{ i, along: 'x' }}><Card {item} lit={i === bar.cursor} onclick={() => bar.pick(item)} onpointermove={() => (bar.cursor = i)} /></div>{:else}<Text role="title">Nothing called that</Text>{/each}
    </div>
    {#if bar.current}
      <div class="about">
        <div><Text role="title">{bar.current.name}</Text>{#if bar.current.note}<Text quiet>{bar.current.note}</Text>{/if}</div>
        {#if bar.current.title && bar.current.kind === 'title'}<div class="acts">{#each bar.actions(bar.current.title).slice(0, -1) as action (action.id)}<Page item={action} onclick={() => bar.pick(action)} />{/each}</div>{/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .line { position: absolute; inset: var(--space-edge) auto auto var(--space-edge); display: grid; justify-items: start; gap: var(--space-nest); }
  :global(.bar-line) { display: flex; align-items: center; gap: var(--space-nest); width: max-content; }
  .drop { flex: none; }
  /* On a phone the whole line is used, so every choice is as wide as a thumb. */
  .phone { right: var(--space-edge); grid-template-columns: minmax(0, 1fr); }
  .phone > :global(.bar-line) { width: 100%; }
  .phone .drop { flex: 1; min-width: 0; }
  .second { min-width: 0; }
  .phone > .second { width: 100%; }
  :global(.bar-drop) { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); flex: none; width: max-content; max-width: min(var(--size-panel), calc(100vw - 2 * calc(var(--reach-blur) - var(--space-edge)))); height: var(--size-control); border-radius: var(--radius-round); overflow: hidden; pointer-events: auto; cursor: pointer; }
  /* Open, only the glass is left of it. The field in it is still the one you type in. */
  :global(.bar-drop[data-open]) { width: var(--size-control); }
  :global(.bar-drop[data-open]:not([data-find])) > :global(.field) { padding-inline: calc((var(--size-control) - var(--size-icon)) / 2); }
  :global(.bar-drop[data-find]) { width: min(var(--size-panel), calc(100vw - 2 * var(--space-edge))); max-width: none; }
  .veil { position: absolute; inset: 0 0 auto; height: calc(calc(var(--reach-blur) - var(--space-edge)) + var(--size-card) + 3 * calc(var(--reach-blur) - var(--space-edge))); }
  .veil > :global(.bar-veil) { width: 100%; height: 100%; }
  .found { position: absolute; inset: calc(var(--reach-blur) - var(--space-edge)) 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-gap); pointer-events: auto; }
  .cards { display: flex; gap: var(--space-gap); padding-inline: var(--space-edge); scroll-padding-inline: var(--space-edge); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; }
  .cards > div { flex: none; }
  .about { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-section); min-height: var(--size-control); padding-inline: var(--space-edge); }
  .acts { display: flex; gap: var(--space-nest); }
</style>
