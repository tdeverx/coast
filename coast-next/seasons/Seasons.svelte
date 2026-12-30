<!-- For You with the season effects, one at a time, and a panel to pick which and to set it. What can be set comes from the kit (`effectSettings`, `airSettings`), so a new setting shows up here by itself. Nothing in the app uses this page. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import { air, airSettings, Button, Cell, Cells, Dock, effectSettings, Fireworks, Fog, screen, Scroll, Segmented, Slider, Stack, Storm, Surface, Swap, theme, untouched, Weather, type Air, type Amount, type EffectName, type EffectInk, type FireworkKind, type Several } from '../../coastal';
  import ForYou from '../for-you/ForYou.svelte';
  import { review } from '../for-you/review/state.svelte';
  const choices = [{ value: 'fireworks', label: 'Fireworks' }, { value: 'snow', label: 'Snow' }, { value: 'rain', label: 'Rain' }, { value: 'fog', label: 'Fog' }, { value: 'storm', label: 'Storm' }, { value: 'none', label: 'None' }];
  const surfaces = [{ value: 'glass', label: 'Glass' }, { value: 'plain', label: 'Plain' }];
  let picked = $state<EffectName | 'none'>('fireworks'), surface = $state('glass'), open = $state(false), view = $state('effect');
  $effect(() => {
    const finish = { ...untouched, kind: surface as 'glass' | 'plain' };
    untrack(() => { theme.primary = theme.secondary = theme.controls = finish; });
  });
  review.rate = false;

  type Values = Record<string, number | readonly string[]>;
  const usual = (settings: Record<string, Amount | Several>): Values => Object.fromEntries(Object.entries(settings).map(([key, set]) => [key, set.usual]));
  const names = Object.keys(effectSettings) as EffectName[];
  const set = $state(Object.fromEntries(names.map((name) => [name, usual(effectSettings[name])])) as Record<EffectName, Values>);
  const amounts = (name: EffectName) => set[name] as Record<string, number>;
  const falls = $derived(picked === 'snow' || picked === 'rain' ? picked : undefined);
  // What fell last, so it can fade once something else is picked.
  let fell = $state<'snow' | 'rain'>('snow');
  $effect(() => { if (falls) fell = falls; });
  const shows = $derived(picked === 'none' ? 'air' : view);
  const title = (name: string) => name[0]!.toUpperCase() + name.slice(1);
</script>

{#snippet lines(settings: Record<string, Amount | Several>, now: Values)}
  {#each Object.entries(settings) as [key, one] (key)}
    {#if 'min' in one}
      <Cell label={one.label} value={`${now[key]}`} onreset={now[key] === one.usual ? undefined : () => (now[key] = one.usual)}><Slider bind:value={() => now[key] as number, (to) => (now[key] = to)} min={one.min} max={one.max} step={one.step} /></Cell>
    {:else}
      {@const on = now[key] as readonly string[]}
      <Cell label={one.label} value={on.length === one.of.length ? 'All' : on.length > 2 ? `${on.length} of ${one.of.length}` : on.map(title).join(', ')} onreset={on.join() === one.usual.join() ? undefined : () => (now[key] = one.usual)}>
        {#snippet details()}{#each one.of as name (name)}<Cell label={title(name)} pressed={on.includes(name)} disabled={on.length === 1 && on[0] === name} onclick={() => (now[key] = one.of.filter((other) => (other === name) !== on.includes(other)))} />{/each}{/snippet}
      </Cell>
    {/if}
  {/each}
{/snippet}

<ForYou>
  {#snippet effects(shown)}
    <Weather {...amounts(fell)} kind={fell} shown={shown && !!falls} />
    <Fireworks {...amounts('fireworks')} colours={set.fireworks.colours as readonly EffectInk[]} kinds={set.fireworks.kinds as readonly FireworkKind[]} shown={shown && picked === 'fireworks'} />
    <Fog {...amounts('fog')} colours={set.fog.colours as readonly EffectInk[]} shown={shown && picked === 'fog'} />
    <Storm {...amounts('storm')} colours={set.storm.colours as readonly EffectInk[]} shown={shown && picked === 'storm'} />
  {/snippet}
  {#snippet panel()}
    <Dock at="left" wide={!open} above={screen.phone}>
      {#if open}
        <Surface material="glass" size="panel" nest>
          <Swap what={shows}>{#snippet children(shows)}<Scroll label="Settings"><Cells>{#if shows === 'air' || picked === 'none'}{@render lines(airSettings, air as Air)}{:else}{@render lines(effectSettings[picked], set[picked])}{/if}</Cells></Scroll>{/snippet}</Swap>
          <Stack across>
            {#if picked !== 'none'}<Button material="none" label={title(picked)} pressed={shows === 'effect'} onclick={() => (view = 'effect')} />{/if}
            <Button material="none" label="Air, for all" pressed={shows === 'air'} onclick={() => (view = 'air')} />
            <Button bare material="none" icon="close" label="Close" onclick={() => (open = false)} />
          </Stack>
        </Surface>
      {:else}
        <Stack across="wrap"><Segmented label="Season effect" options={choices} bind:value={picked} /><Segmented label="Made of" options={surfaces} bind:value={surface} /><Button icon="settings" label="Settings" onclick={() => (open = true)} /></Stack>
      {/if}
    </Dock>
  {/snippet}
</ForYou>
