<!-- Only there to try things: which way is picked, and which move is shown. Going to another way shows the same move again, so the two can be compared. -->
<script lang="ts">
  import { tick } from 'svelte';
  import { Button, Cell, Dialog, Divider, Stack, Text } from '../../coastal';
  import * as pool from '../row-styles/pool';
  import { usePlays } from '../core/plays.svelte';
  import { going } from './going.svelte';
  import { groups, moves, ways, type MoveId, type Way } from './ways';
  let about = $state(false), run = 0;
  const at = $derived(ways.indexOf(going.way)), move = $derived(moves.find(({ id }) => id === going.move)!);
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
  const { playback } = usePlays();
  /** The move that was shown is over. */
  const over = async () => { await wait(120); while (going.busy) await wait(60); };
  const here = () => document.querySelector<HTMLElement>('.turns > .here')!;
  /** There at once, with nothing on the way. */
  const stand = async (hash: string) => {
    going.still = true;
    if (playback.whole) playback.leave();
    playback.stop();
    if (document.querySelector('[aria-label="Search and go"] input, input[aria-label="Search and go"]')) press(document.querySelector('[aria-label="Close"]'));
    if (location.hash.slice(1) !== hash) location.hash = hash;
    await wait(80); await tick();
    going.still = false;
  };
  const press = (node: Element | null | undefined) => (node as HTMLElement | null | undefined)?.click();
  const button = (label: string) => [...document.querySelectorAll<HTMLElement>('[role="radio"], button')].find((one) => !one.closest('[inert]') && (one.getAttribute('aria-label') ?? one.textContent)?.trim() === label);
  /** A card in a row, brought into sight. */
  const card = (row: number, n: number) => { const rows = [...here().querySelectorAll<HTMLElement>('main > .sections [role="group"]')].filter((one) => one.querySelectorAll('img').length > 2), one = rows[row]; one?.scrollIntoView({ block: 'center', behavior: 'instant' }); return one?.children[n]?.querySelector<HTMLElement>('button.open, a.open, button, a'); };
  const title = `title-${encodeURIComponent(pool.one('zootopia').id)}`;
  const plays: Record<MoveId, (mine: () => boolean) => Promise<void>> = {
    async home() { await stand('for-you'); await wait(500); press(button('Upcoming')); },
    async grid() { await stand('discover-movie'); await wait(500); press(button('Library')); },
    async open() { await stand('for-you'); const one = card(0, 1); await wait(500); press(one); },
    async next() { await stand(title); const one = card(-1 + [...here().querySelectorAll('main > .sections [role="group"]')].length, 1) ?? card(0, 1); await wait(500); press(one); },
    async play(mine) { await stand(title); await wait(500); going.pressed = undefined; const line = button('Play') ?? button('Resume'); if (line) press(line); await over(); await wait(1600); if (mine() && playback.whole) playback.leave(); },
    async back(mine) { await stand('for-you'); const one = card(0, 1); going.still = true; press(one); await wait(150); going.still = false; await wait(700); if (mine()) press(button('Back') ?? document.querySelector('[aria-label^="Back"]')); },
    async jump(mine) { await stand('for-you'); await wait(400); window.dispatchEvent(new KeyboardEvent('keydown', { key: '/' })); await wait(700); const field = document.querySelector<HTMLInputElement>('[data-layer="bar"] input'); if (!field || !mine()) return; for (const text of ['H', 'HB', 'HBO']) { field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); await wait(140); } await wait(600); if (mine()) press(document.getElementById('studio-HBO') ?? document.querySelector('[data-layer="bar"] [id*="studio-HBO"], [data-layer="bar"] [role="option"]')); },
  };
  const show = async (id: MoveId = going.move) => { going.move = id; const mine = ++run; await plays[id](() => mine === run); };
  const pick = (way: Way) => { going.way = way; void show(); };
  const step = (by: number) => pick(ways[(at + by + ways.length) % ways.length]!);
  const key = (event: KeyboardEvent) => {
    const on = event.target instanceof Element ? event.target : undefined;
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || on?.closest('input, textarea, [contenteditable], [role="slider"], [role="menu"], [role="radiogroup"]') || document.querySelector('.film')) return;
    const does = { ArrowLeft: () => step(-1), ArrowRight: () => step(1), r: () => void show() }[event.key];
    if (!does) return;
    event.preventDefault(); event.stopPropagation(); does();
  };
  if (typeof window !== 'undefined') Object.assign(window, { tries: { going, show, ways } });
</script>

<svelte:window onkeydowncapture={key} />

{#snippet all()}{#each groups as group, i (group)}{#if i}<Divider />{/if}{#each ways.filter((way) => way.group === group) as way (way.id)}<Cell icon={way.icon} label={`${ways.indexOf(way) + 1} ${way.name}`} pressed={way === going.way} onclick={() => pick(way)} />{/each}{/each}{/snippet}
{#snippet every()}{#each moves as { id, name, icon } (id)}<Cell {icon} label={name} pressed={id === going.move} onclick={() => void show(id)} />{/each}<Divider /><Cell icon="clock" label="Slowly" pressed={going.slow} onclick={() => { going.slow = !going.slow; void show(); }} /><Cell icon="eye" label="With less movement" pressed={going.calm} onclick={() => { going.calm = !going.calm; void show(); }} />{/snippet}

<div class="tries" data-tries><Stack across>
    <Button bare icon="left" label="Previous way" onclick={() => step(-1)} />
    <Button bare icon="right" label="Next way" onclick={() => step(1)} />
    <Button label={`${at + 1} ${going.way.name}`} hint={going.way.line} menu={all} />
    <Button label={move.name} hint="Which move it shows" menu={every} />
    <Button bare icon="retry" label="Show it again" onclick={() => void show()} />
    <Button bare icon="info" label="About this one" opens="dialog" onclick={() => (about = true)} />
  </Stack></div>
<Dialog bind:open={about} title={`${at + 1} ${going.way.name}`}>
  {#each [['Its rule', going.way.rule], ['Good at', going.way.good], ['Bad at', going.way.bad]] as [name, says] (name)}<Stack gap="tight"><Text as="h3">{name}</Text><Text as="p" role="read" quiet>{says}</Text></Stack>{/each}
  {#snippet actions()}<Button label="Close" onclick={() => (about = false)} />{/snippet}
</Dialog>

<style>
  /* The media bar has the foot, search the other end. The sidebar's button keeps its place. */
  .tries { position: absolute; inset: var(--space-edge) calc(var(--space-edge) + var(--size-control) + var(--space-gap)) auto auto; pointer-events: auto; }
</style>
