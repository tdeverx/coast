<!-- Everything one award can be set to: every option of the old lab, in its order, as lines of the kit. -->
<script lang="ts">
  import { coinMetals, designs, editions, finishNames, layers, lightMoves, lights, milestones, sparkColours, startLook, ticketShapes, type Look } from '../../renderers/awards/index.js';
  import { Button, Cell, Cells, Field, Picker, Slider, Stack, Swap, Switch, Text, type IconName } from '../../coastal';
  import type { Face } from '../../renderers/awards/index.js';
  import type { Lab } from './lab.svelte';
  import { small, titles, type Kind, type Slot } from './pictures';
  let { lab, onreset, onflip, onreveal, onburst }: { lab: Lab; onreset: () => void; onflip: () => void; onreveal: () => void; onburst: () => void } = $props();
  const { artwork, diary } = $derived(lab), form = $derived(lab.form), side = $derived(lab.side);

  type Entries = Record<string, string | { name: string }>;
  const choices = (all: Entries) => Object.entries(all).map(([value, one]) => ({ value, label: typeof one === 'string' ? one : one.name }));
  const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1);
  const finishes = Object.fromEntries(finishNames.map((name) => [name, capital(name)]));
  const stocks: Record<string, string> = { coin: 'Centre metal', ticket: 'Ticket stock', stamp: 'Stamp issue', weekly: 'Card stock', arcade: 'Ticket roll' };
  const named = [...Object.values(milestones).map(({ name }) => ({ value: name, label: name })), { value: 'custom', label: 'Custom title' }];
  const locked = [['Relief', 'Depth 100%, luminance 30%, 0.5 px softening, 2048 px'], ['Surface', 'Hairline scratches 5%, circulation scuffs 3%'], ['Proof matte and shiny', 'Base and inscription 100 and 100, front logo 40 and 100, reverse artwork 60 and 100'], ['Rim reverse proof', 'Matte 50%, shiny 100%']] as const;
  const map = $derived(lab.maps?.[side === 'back' ? 1 : 0]);
  const looks = $derived(form === 'coin' && map && artwork.sample ? [['Source', artwork.sample[lab.artworkSlot].frame], ['Height', map.height], ['Normals', map.normal]] as const : []);
  const status = $derived(form === 'weekly' ? `${diary.week?.count ?? 0} of 7 days watched` : diary.error || (artwork.sample?.country ? `${lab.travel?.total ?? 0} titles, ${lab.travel?.country}` : 'Choose a title with a country of origin.'));
  const pictures = $derived(artwork.gallery?.[lab.kind] ?? []), chosen = $derived(artwork.sample?.chosen[lab.artworkSlot]);
  let file = $state('');
</script>

{#snippet pick(icon: IconName, label: string, all: Entries, value: string, change: (value: string) => void, disabled = false)}
  <Picker {icon} {label} options={choices(all)} {value} {disabled} onchange={(to) => change(to as string)} />
{/snippet}
{#snippet much(icon: IconName, label: string, key: 'turn' | 'height' | 'strength' | 'warmth' | 'stars' | 'glitter' | 'dust', min: number, max: number, unit: '%' | '°', disabled = false)}
  <Cell {icon} {label} value={`${lab.look[key]}${unit}`}><Slider {min} {max} {disabled} value={lab.look[key]} says={(value) => `${value} ${unit === '%' ? 'percent' : 'degrees'}`} onchange={(value) => lab.set({ [key]: value } as Partial<Look>)} /></Cell>
{/snippet}
{#snippet face()}{@render pick('refresh', 'Face', { front: 'Front', back: 'Back' }, side ?? 'front', (to) => (lab.sides[form] = to as Face))}{/snippet}
{#snippet stock()}{#if Object.hasOwn(editions, form)}{@render pick(form === 'coin' ? 'trophy' : 'file', stocks[form]!, editions[form]!, lab.edition[form]!, (to) => (lab.edition[form] = to))}{/if}{/snippet}

<Stack>
  <Button wide icon="trophy" label="Reveal" disabled={!lab.design} onclick={onreveal} />
  {#if form === 'coin'}
    <Cells title="Metal">
      {@render stock()}
      {@render pick('orbit', 'Rim metal', coinMetals, lab.rim, (to) => (lab.rim = to))}
      {@render pick('sparkle', 'Iridescence', { off: 'Off', centre: 'Centre only', rim: 'Rim only', both: 'Whole coin' }, lab.coat, (to) => (lab.coat = to))}
      {@render pick('layers', 'Coating coverage', { all: 'All areas', raised: 'Raised only', flat: 'Flat only' }, lab.coverage, (to) => (lab.coverage = to), lab.coat === 'off')}
      {@render face()}
    </Cells>
    <Stack gap="nest" onsend={() => { if (lab.label !== 'custom' || lab.custom.trim()) lab.strike(); }}>
      <Cells title="Inscription">
        <Picker icon="flag" label="Achievement" options={named} bind:value={lab.label} />
        <Swap id={lab.label === 'custom' ? 'custom' : undefined} what={lab.label === 'custom' || undefined}>{#snippet children()}<Cell icon="uppercase" label="Title"><Field length={60} placeholder="Achievement title" bind:value={lab.custom} /></Cell>{/snippet}</Swap>
        <Cell icon="user" label="Username"><Field length={40} bind:value={lab.username} /></Cell>
        <Cell icon="calendar" label="Date"><Field kind="date" bind:value={lab.date} /></Cell>
      </Cells>
      <Button wide submit icon="trophy" label="Strike coin" disabled={lab.label === 'custom' && !lab.custom.trim()} />
    </Stack>
    <Cells label="Locked settings" message={lab.processing || undefined}>
      <Cell icon="key" label="Locked settings">{#snippet details()}
        {#each locked as [label, line] (label)}<Cell {label} {line} long />{/each}
        {#each looks as [label, canvas] (label)}<Cell art={small(canvas)} {label} />{/each}
      {/snippet}</Cell>
      {#if lab.processing && !lab.processing.startsWith('Preparing')}<Cell icon="retry" label="Retry relief" onclick={() => lab.retry++} />{/if}
    </Cells>
  {:else if form === 'ticket'}
    <Cells title="Ticket">
      {@render stock()}
      {@render pick('crop', 'Die', ticketShapes, lab.shape, (to) => (lab.shape = to))}
      {@render face()}
    </Cells>
    <Cells title="Print">
      {@render pick('image', 'Print design', designs[lab.ticketSide], lab.styles[lab.ticketSide].design, (to) => (lab.styles[lab.ticketSide].design = to))}
      {@render pick('layers', 'Layer', layers[lab.ticketSide], lab.layer[lab.ticketSide], (to) => (lab.layer[lab.ticketSide] = to))}
      {@render pick('sparkle', 'Finish', finishes, lab.layerStyle.finish, (to) => (lab.layerStyle.finish = to))}
      {@render pick('sliders', 'Relief', { flat: 'Flat', raised: 'Raised', recessed: 'Recessed' }, lab.layerStyle.relief, (to) => (lab.layerStyle.relief = to))}
      <Cell icon="ruler" label="Relief depth" value={`${Math.round(lab.layerStyle.depth * 100)}%`}><Slider value={Math.round(lab.layerStyle.depth * 100)} disabled={lab.layerStyle.relief === 'flat'} says={(depth) => `${depth} percent`} ondone={(depth) => (lab.layerStyle.depth = depth / 100)} /></Cell>
    </Cells>
    <Cells title="Admission" message={lab.ticket?.admission ? 'Admitted' : 'Unused ticket'}>
      <Cell icon="ticket" label="Use ticket" disabled={!lab.ticket || !!lab.ticket.admission} onclick={() => lab.admit(true)} />
      <Cell icon="undo" label="Reset ticket" disabled={!lab.ticket?.admission} onclick={() => lab.admit(false)} />
    </Cells>
  {:else if form === 'card'}
    <Cells title="Card" message={lab.altStatus || undefined}>
      {@render pick('flag', 'Achievement', milestones, lab.milestone, (to) => (lab.milestone = to))}
      {@render face()}
      {#if side === 'front'}
        {@render pick('image', 'Front artwork', { single: 'Single image', lenticular: 'Lenticular' }, lab.cardImage, (to) => (lab.cardImage = to))}
        {@render pick('sparkle', 'Front finish', { original: 'Original layered finish', ...finishes }, lab.cardFinish, (to) => (lab.cardFinish = to))}
      {/if}
    </Cells>
  {:else if form === 'stamp'}
    <Cells title="Stamp">{@render stock()}</Cells>
  {:else if form === 'arcade'}
    <Cells title="Tickets" message={`${lab.issued} issued${lab.issued > 3 ? ', showing latest three' : ''}`}>
      {@render stock()}
      <Cell icon="ticket" label="Dispense ticket" disabled={!artwork.sample} onclick={lab.dispense} />
    </Cells>
  {:else}
    <Cells title={form === 'weekly' ? 'Week' : 'Travel'} message={status}>
      {@render stock()}
      {#if lab.isTravel && lab.travelOptions.length && lab.travel}<Picker icon="globe" label="Country page" options={lab.travelOptions.map(({ id, label }) => ({ value: id, label }))} value={`${lab.travel.code}:${lab.travel.page - 1}`} onchange={(to) => (diary.page = to as string)} />{/if}
      <Cell icon="calendar" label="Watch date"><Field kind="date" max={diary.today} bind:value={() => diary.day, (to) => (diary.day = to)} /></Cell>
      <Cell icon={lab.logged ? 'check' : 'plus'} label={lab.logged ? 'Watch already logged' : 'Log preview watch'} disabled={!artwork.sample || !diary.validDate() || lab.logged || diary.busy || (lab.isTravel && !artwork.sample.country)} onclick={lab.log} />
    </Cells>
  {/if}

  <Cells title="Light">
    {@render pick('moon', 'Light', lights, lab.look.light, (light) => lab.set({ light }))}
    {@render pick('orbit', 'Movement', lightMoves, lab.look.moves, (moves) => lab.set({ moves }))}
    {@render much('refresh', 'Direction', 'turn', 0, 360, '°', lab.look.moves !== 'still')}
    {@render much('ruler', 'Height', 'height', 0, 90, '°', lab.look.moves === 'hand')}
    {@render much('sliders', 'Strength', 'strength', 30, 200, '%')}
    {@render much('fire', 'Warmth', 'warmth', -100, 100, '%')}
  </Cells>
  <Cells title="Sparkle">
    {@render much('star', 'Stars', 'stars', 0, 100, '%')}
    {@render much('sparkle', 'Glitter', 'glitter', 0, 100, '%')}
    {@render much('wave', 'Dust in the air', 'dust', 0, 100, '%')}
    {@render pick('layers', 'Colour', sparkColours, lab.look.colour, (colour) => lab.set({ colour }))}
    <Cell icon="film" label="Passing shine"><Switch bind:on={() => lab.look.sweep, (sweep) => lab.set({ sweep })} /></Cell>
    <Cell icon="play" label="Set off a burst" onclick={onburst} />
  </Cells>
  <Button icon="undo" label="Reset light and sparkle" disabled={lab.look === startLook} onclick={() => (lab.look = startLook)} />

  <Cells title="Artwork" message={artwork.busy ? 'Loading artwork…' : artwork.notice || undefined}>
    {#if form === 'ticket' || form === 'stamp'}{@render pick('layers', 'Artwork slot', { logo: 'Logo', scene: 'Scene' }, lab.slot, (to) => (lab.slot = to as Slot))}{/if}
    <Picker icon="film" label="Preview title" options={titles.map(({ id, title, year }) => ({ value: id, label: title, line: year }))} value={artwork.sample?.title.id ?? ''} onchange={(to) => artwork.preview(to as string)} />
    {@render pick('collection', 'Artwork type', { logos: 'Logos', backdrops: 'Backdrops', posters: 'Posters' }, lab.kind, (to) => (lab.kind = to as Kind))}
    <Picker icon="image" label="Choose image" options={pictures.map(({ id, label, url }) => ({ value: id, label, art: url }))} value={pictures.some(({ id }) => id === chosen) ? chosen : undefined} empty={chosen === 'own' ? 'Your own' : 'Choose'} onchange={(to) => artwork.pick(lab.kind, to as string, lab.artworkSlot)} />
    <Cell icon="upload" label={lab.artworkSlot === 'logo' ? 'Your own logo' : 'Your own scene'}><Field kind="file" accept="image/*" bind:value={file} onfiles={(files) => artwork.own(files[0], lab.artworkSlot)} /></Cell>
    <Cell icon="search" label="Search"><Field kind="search" length={180} placeholder="Movie or series" bind:value={artwork.query} onchange={artwork.search} /></Cell>
    {#each artwork.found as { id, title, year } (id)}<Cell label={title} line={year} pressed={artwork.sample?.title.id === id} onclick={() => artwork.preview(id)} />{/each}
    <Cell icon="shuffle" label="Shuffle" disabled={artwork.busy} onclick={artwork.shuffle} />
  </Cells>

  <Cells title="Preview">
    <Cell icon="orbit" label={form === 'coin' ? 'Spin' : 'Tilt'}><Switch bind:on={lab.moving} /></Cell>
    <Cell icon="undo" label="Reset view" onclick={onreset} />
    {#if form === 'ticket' || form === 'postcard'}<Cell icon="refresh" label="Turn over" onclick={() => { if (form === 'ticket') lab.sides.ticket = side === 'front' ? 'back' : 'front'; else onflip(); }} />{/if}
  </Cells>
  <Text quiet role="small">All titles are made up. A picture you choose stays in this browser.</Text>
</Stack>
