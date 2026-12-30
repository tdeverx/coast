<!-- For trying things, not in the app: what the theme in use is made of, laid open, in dark and in light apart. What comes out of it is copied into src/next/settings/themes.ts. -->
<script lang="ts">
  import { Cell, Cells, Field, Picker, Segmented, Slider, Stack, lasts, scheme, type Finish, type Slot } from '../../coastal';
  import { extras, plain } from '../../coastal/plain';
  import { colours, said } from '../../src/next/settings/colours';
  import { presets } from '../../src/next/settings/themes';
  import type { Themes } from '../../src/next/settings/themes.svelte';
  import { keeps } from './tuned';
  let { themes }: { themes: Themes } = $props();
  const slots = [
    { id: 'primary', label: 'Primary', line: 'Badges, and buttons on pictures and in the player.' },
    { id: 'secondary', label: 'Secondary', line: 'The pill, the sidebar, menus, the search and the player.' },
    { id: 'controls', label: 'Controls', line: 'What comes up under your finger in segments, switches and sliders.' },
  ] as const;
  const all = $derived(colours()), now = $derived(themes.now[scheme.now]);
  const put = (one: typeof themes.now) => { themes.all = themes.all.map((was) => (was.id === one.id ? one : was)); keeps(themes.all); };
  const set = (slot: Slot, change: Partial<Finish>) => put({ ...themes.now, [scheme.now]: { ...now, [slot]: { ...now[slot], ...change } } });
  const muchOf = (finish: Finish) => (finish.kind === 'glass' ? finish.amount : finish.opacity);
  const line = $derived(JSON.stringify(themes.now));
  let copied = $state(false), byHand = $state(false);
  const copy = async () => { try { await navigator.clipboard.writeText(line); copied = true; setTimeout(() => (copied = false), lasts.brief * 1000); } catch { byHand = true; } };
</script>

<Stack>
  <Segmented label="Dark or light" options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} bind:value={() => scheme.now as string, (to) => { themes.mode = to as 'dark' | 'light'; }} />
  <Cells title={`${themes.now.name}, both`}>
    <Cell icon={copied ? 'check' : 'copy'} label={copied ? 'Copied' : 'Copy'} onclick={copy} />
    {#if byHand}<Cell label="Theme"><Field value={line} /></Cell>{/if}
    <Cell icon="history" label="Start over" onclick={() => put(presets.find(({ id }) => id === themes.now.id)!)} />
  </Cells>
  {#each slots as slot (slot.id)}
    {@const it = now[slot.id]}
    <Cells title={slot.label} message={slot.line}>
      <Picker icon="layers" label="Material" options={[{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }]} bind:value={() => it.kind as string, (to) => set(slot.id, { kind: to as Finish['kind'] })} />
      <Picker icon="sparkle" label="Colour" options={all} bind:value={() => it.tint as string, (to) => set(slot.id, { tint: to as Finish['tint'] })} />
      <Cell icon="sparkle" label="Tint" value={`${muchOf(it)}%`}><Slider value={muchOf(it)} onchange={(to) => set(slot.id, it.kind === 'glass' ? { amount: Math.round(to) } : { opacity: Math.round(to) })} /></Cell>
      {#if it.kind === 'plain'}<Cell icon="eye" label="Blur" value={`${it.blur}`}><Slider max={plain.blur.most} value={it.blur} onchange={(blur) => set(slot.id, { blur })} /></Cell>{/if}
      {#each ['border', 'gradient', 'shadow'] as const as part (part)}<Cell icon="layers" label={said(part)} value={`${it[part]}%`}><Slider max={extras.most} value={it[part]} onchange={(to) => set(slot.id, { [part]: to })} /></Cell>{/each}
    </Cells>
  {/each}
</Stack>
