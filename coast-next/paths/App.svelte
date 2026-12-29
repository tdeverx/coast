<!-- Four ways to play with what you watch, on one coast. The foot is the same for all: what is up next, and a button that watches it. Only for trying, nothing here runs in the app. -->
<script lang="ts">
  import { Button, Caption, Cell, Cells, Dock, Edge, Frame, Icon, Pill, Segmented, Side, Stack, Stage, screen, type NoteContent } from '../../coastal';
  import { Builder, Detective, Explorer, Raider, type Game } from './games.svelte';
  import Hub from './Hub.svelte';
  import { World } from './world/stage';

  const world = new World(), names = ['explorer', 'raider', 'builder', 'detective'] as const; type Name = (typeof names)[number];
  let notes = $state.raw<NoteContent[]>([]); const tell = (note: NoteContent) => { notes = [note, ...notes.filter(({ id }) => id !== note.id)].slice(0, 3); };
  const made: Partial<{ explorer: Explorer; raider: Raider; builder: Builder; detective: Detective }> = {};
  /** Each is made when it is first opened. */
  const get = (name: Name): Game => name === 'explorer' ? (made.explorer ??= new Explorer(world, tell)) : name === 'raider' ? (made.raider ??= new Raider(world, tell)) : name === 'builder' ? (made.builder ??= new Builder(world, tell)) : (made.detective ??= new Detective(world, tell));
  const asked = () => names.find((one) => one === location.hash.slice(1)) ?? 'explorer';
  let on = $state<Name>(asked()), open = $state(!screen.phone), rests = $state(0), room = $state(0), over = $state(false), stands = $state(0), said = $state<NoteContent>(), frames = 0;
  const game = $derived(get(on));
  // Glass over the coast looks at it again, but not for every picture of it.
  world.onframe = () => { if (++frames % 3 === 0) rests++; };
  $effect(() => { const { place } = get(on); world.go(place); if (location.hash.slice(1) !== on) history.replaceState(null, '', `#${on}`); });
  if (import.meta.env.DEV || location.search === '?look') Object.assign(window, { coast: { world, get, go: (name: Name) => (on = name) } });
</script>

<svelte:window onhashchange={() => (on = asked())} />

{#snippet stage()}<Stage label="The coast" draw={world.draw} {rests} aside={open && !screen.phone} onaside={(share) => world.room(share * 408)} />{/snippet}

{#snippet bar()}
  <Dock at="top" leave={room} shown={!(screen.phone && open)}>
    {#snippet start()}<Segmented label="Which game" size={screen.phone ? 'small' : 'control'} options={names.map((value, i) => ({ value, label: `${i + 1} ${value[0]!.toUpperCase()}${value.slice(1)}` }))} bind:value={() => on, (value) => (on = value as Name)} />{/snippet}
  </Dock>
{/snippet}

{#snippet blur()}
  <Edge at="bottom" by="focus" shade shown={!!said} above {stands} art={said?.art} />
  <Edge at="right" shade shown={open} />
{/snippet}

{#snippet hub()}<Side label="The game" {open} page={{ id: on, title: `${names.indexOf(on) + 1}. ${on[0]!.toUpperCase()}${on.slice(1)}`, content }}><Stack /></Side>{/snippet}
{#snippet content()}<Hub {on} {game} />{/snippet}

{#snippet pill()}
  <Pill notes={[]} label="The game" pressed={open} onclick={() => (open = !open)} bind:reach={room} bind:over><Icon name="gamepad" /></Pill>
{/snippet}

{#snippet toast()}<Caption {notes} aside={open && !screen.phone} above onleave={(note) => (notes = notes.filter(({ id }) => id !== note.id))} bind:saying={said} bind:stands />{/snippet}

{#snippet player()}
  <Dock at="left" shown={!(screen.phone && open)}>
    <Cells label="Up next">
      <Cell art={game.up.art} icon={game.up.art ? undefined : 'film'} label={game.up.name} line={game.up.line}>
        {#if game.other}<Button bare size="small" icon="shuffle" label="Something else" disabled={game.busy} onclick={() => game.other?.()} />{/if}
        <Button size="small" tinted icon="play" label="Watch" busy={game.busy} onclick={() => game.watch()} />
      </Cell>
    </Cells>
  </Dock>
{/snippet}

<Frame {stage} {bar} {blur} {hub} {pill} {player} {toast} />
