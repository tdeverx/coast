<!-- The theme: first the ready ones as lines, each with a little of its three materials at its end, and one press takes it. What a theme is made of is a step further in. Only lines of the kit. -->
<script lang="ts">
  import { Cell, Cells, Field, Lazy, Picker, Slider, Stack, Surface, swatchOf, Themed, type Finish, type Slot, type Theme } from '../../../coastal';
  import { extras, plain, tints } from '../../../coastal/plain';
  import { slots } from '../../materials/slots';
  import { longest } from '../../materials/themes';
  import type { Themes } from '../../materials/themes.svelte';
  let { themes, path, onopen }: {
    themes: Themes;
    /** Where in it you are: nothing, `adjust`, or `adjust` and one of the materials. */
    path: string[]; onopen: (id: string) => void;
  } = $props();
  const slot = $derived(path[0] === 'adjust' ? slots.find(({ id }) => id === path[1]) : undefined), now = $derived(slot && themes.theme[slot.id]);
  const said = (word: string) => word[0]!.toUpperCase() + word.slice(1);
  const colours = Object.keys(tints).map((value) => ({ value, label: said(value), art: swatchOf(value as Finish['tint']) }));
  const kinds = $derived(slot ? [{ value: 'glass', label: `${slot.glass} glass` }, { value: 'plain', label: 'Plain' }] : []);
  const muchOf = (finish: Finish) => (finish.kind === 'glass' ? finish.amount : finish.opacity);
  const tells = (finish: Finish) => `${finish.kind === 'glass' ? 'Glass' : 'Plain'}${muchOf(finish) ? `, ${finish.tint}` : ''}`;
  const only = (finish: Finish): Theme => ({ primary: finish, secondary: finish, controls: finish });
  let copied = $state(false), asks = $state(false), wrong = $state(false), line = $state('');
  const copy = async () => { if (themes.now && await themes.copy(themes.now)) { copied = true; setTimeout(() => (copied = false), 1600); } };
  const take = (words: string) => { wrong = !themes.paste(words); if (!wrong) { asks = false; line = ''; } };
  const paste = async () => { try { if (themes.paste(await navigator.clipboard.readText())) return; } catch { /* asked for by hand below */ } asks = !asks; wrong = false; };
</script>

<!-- One of the three, as a small round of it. They are three and stay three; the themes are the list, and that is a Lazy. -->
{#snippet round(theme: Theme, id: Slot, label: string)}<Themed theme={only(theme[id])}><Surface material={id === 'secondary' ? 'glass' : 'clear'} shape="circle" size="small" {label} /></Themed>{/snippet}
{#snippet sample(theme: Theme)}<Stack across gap="tight">{@render round(theme, 'primary', 'Primary')}{@render round(theme, 'secondary', 'Secondary')}{@render round(theme, 'controls', 'Controls')}</Stack>{/snippet}

{#if slot && now}
  <Cells message={slot.line}>
    <Picker icon="layers" label="Material" options={kinds} bind:value={() => now.kind as string, (to) => themes.set(slot.id, { kind: to as Finish['kind'] })} />
    <Picker icon="sparkle" label="Colour" options={colours} bind:value={() => now.tint as string, (to) => themes.set(slot.id, { tint: to as Finish['tint'] })} />
    <Cell icon="sparkle" label="Tint" value={`${muchOf(now)}%`}><Slider value={muchOf(now)} onchange={(to) => themes.set(slot.id, now.kind === 'glass' ? { amount: Math.round(to) } : { opacity: Math.round(to) })} /></Cell>
    {#if now.kind === 'plain'}<Cell icon="eye" label="Blur" value={`${now.blur}`}><Slider max={plain.blur.most} value={now.blur} onchange={(blur) => themes.set(slot.id, { blur })} /></Cell>{/if}
    {#each ['border', 'gradient', 'shadow'] as const as part (part)}<Cell icon="layers" label={said(part)} value={`${now[part]}%`}><Slider max={extras.most} value={now[part]} onchange={(to) => themes.set(slot.id, { [part]: to })} /></Cell>{/each}
  </Cells>
{:else if path[0] === 'adjust'}
  <Stack>
    {#if themes.mine && themes.now}{#key themes.now.id}<Cells title="Name"><Cell label="Name"><Field value={themes.now.name} length={longest} ondone={themes.rename} /></Cell></Cells>{/key}{/if}
    <Cells title="Materials">{#each slots as { id, label } (id)}<Cell icon="layers" {label} value={tells(themes.theme[id])} opens onclick={() => onopen(id)} />{/each}</Cells>
    <Cells title="Share" state={wrong ? 'wrong' : undefined} message={wrong ? 'That is not a theme.' : undefined}>
      <Cell icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} disabled={!themes.now} onclick={copy} />
      <Cell icon="download" label="Paste" onclick={paste} />
      {#if asks}<Cell label="Theme"><Field bind:value={line} placeholder="coast-theme:…" onchange={(words) => { if (words.startsWith('coast-theme:') && words.split(':').length >= 5) take(words); }} ondone={take} /></Cell>{/if}
    </Cells>
    {#if themes.mine && themes.now}<Cells><Cell icon="trash" label="Remove" danger onclick={() => themes.remove(themes.now!)} /></Cells>{/if}
  </Stack>
{:else}
  <Stack>
    <Cells title="Themes">
      <Lazy label="Themes" items={themes.all} key={(one) => one.id} gap="tight">
        {#snippet children(one)}<Cell label={one.name} pressed={themes.now?.id === one.id} onclick={() => themes.pick(one)}>{@render sample(one.theme)}</Cell>{/snippet}
      </Lazy>
    </Cells>
    <Cells>
      <Cell icon="sliders" label="Customise" opens onclick={() => onopen('adjust')} />
      <Cell icon="plus" label="New theme" onclick={themes.add} />
    </Cells>
  </Stack>
{/if}
