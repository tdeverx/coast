<!-- Crafting: what you watch leaves ingredients, and they become a cake or a beer for a movie night. One long table, and the kit over it. -->
<script lang="ts">
  import { Button, Card, Cell, Cells, Dock, Edge, Frame, Segmented, Side, Stack, Stage, Swap, Text, screen } from '../../coastal';
  import { Craft, guests, later, roles } from './craft.svelte';
  import { ingredients } from './ingredients';
  import type { Drop } from './rules';
  import { World, type Place } from './scene/world';

  const craft = new Craft(), places: { value: Place; label: string }[] = [{ value: 'tonight', label: 'Tonight' }, { value: 'bakery', label: 'Bakery' }, { value: 'brewery', label: 'Brewery' }, { value: 'party', label: 'Party' }, { value: 'shelf', label: 'Shelf' }, { value: 'coffee', label: 'Coffee bar' }, { value: 'distillery', label: 'Distillery' }, { value: 'alchemist', label: 'Alchemist' }];
  let world = $state.raw<World>(), pictures = $state.raw(new Map<string, string>()), rests = $state(0), shown = $state(false), share = $state(0);
  const open = $derived(!screen.narrow || shown), beside = $derived(open && !screen.narrow);
  function draw(node: HTMLElement) {
    let gone = false, made: World | undefined;
    void World.make(node).then((one) => { if (gone) return one.stop(); made = world = one; one.onrest = () => { rests++; }; room(share); craft.start(one); pictures = World.pictures(ingredients); });
    return () => { gone = true; made?.stop(); };
  }
  /** The table makes room for the side as it comes. */
  function room(now: number) { share = now; const style = getComputedStyle(document.documentElement), px = (name: string) => parseFloat(style.getPropertyValue(name)); world?.room(now * (px('--size-panel') + 2 * px('--space-edge'))); }
  const picking = $derived(craft.place === 'bakery' || (craft.place === 'brewery' && craft.stood === undefined));
  const role = (drop: Drop) => { if (craft.place === 'bakery') return roles[craft.dough.indexOf(drop)]; if (craft.place === 'brewery' && craft.jar.includes(drop)) return 'In the jar'; };
  const said = (tag: string) => tag[0]!.toUpperCase() + tag.slice(1);
</script>

<svelte:window onresize={() => world?.fit()} />

{#snippet stage()}<Stage {draw} {rests} aside={beside} onaside={room} label="The table, with what you made on it" />{/snippet}

{#snippet bar()}
  <Dock at="top" leave={screen.narrow ? 0 : 408}>
    {#snippet start()}<Segmented label="Where to" options={places} bind:value={() => craft.place, (to) => craft.go(to as Place)} />{/snippet}
    {#snippet end()}{#if screen.narrow}<Button bare icon="list" label="What you have" pressed={shown} onclick={() => { shown = !shown; }} />{/if}{/snippet}
  </Dock>
  <Dock at="left" shown={!screen.narrow || !shown}>
    <Stack>
      <Swap id={craft.words.id} what={craft.words} fit="high" stands="left" said>{#snippet children(words)}
        <Stack gap="nest">{#if words.about}<Text role="small" quiet>{words.about}</Text>{/if}<Text as="h1" role="title">{words.name}</Text><Text as="p" role="read">{words.says}</Text></Stack>
      {/snippet}</Swap>
      <Stack across="wrap">{@render does()}</Stack>
    </Stack>
  </Dock>
{/snippet}

{#snippet does()}
  {#if craft.place === 'tonight'}
    <Button tinted label="To the bakery" disabled={craft.busy} onclick={() => craft.go('bakery')} /><Button label="To the brewery" disabled={craft.busy} onclick={() => craft.go('brewery')} />
  {:else if craft.place === 'bakery'}
    {#if craft.baked}<Button tinted label="Take it to a party" disabled={craft.busy} onclick={() => craft.go('party')} />
    {:else}<Button tinted label="Bake it" disabled={craft.busy || craft.dough.length < 3} onclick={() => craft.bake()} />{/if}
    <Button icon="shuffle" label={craft.baked ? 'Another one' : 'Surprise me'} disabled={craft.busy || craft.have.length < 3} onclick={() => craft.surprise()} />
  {:else if craft.place === 'brewery'}
    {#if craft.stood !== undefined}
      <Button tinted={craft.stood > 2} label="Bottle it" disabled={craft.busy || !craft.stood} onclick={() => craft.bottle()} />
      {#if craft.stood < 3}<Button tinted icon="moon" label="Another night" disabled={craft.busy} onclick={() => craft.watch(craft.next[0]!)} />{/if}
    {:else}
      {#if craft.bottled}<Button tinted label="Take it to a party" disabled={craft.busy} onclick={() => craft.go('party')} />
      {:else}<Button tinted label="Let it stand" disabled={craft.busy || craft.jar.length < 2} onclick={() => craft.stand()} />{/if}
      <Button icon="shuffle" label={craft.bottled ? 'Another one' : 'Surprise me'} disabled={craft.busy || craft.have.length < 2} onclick={() => craft.surprise()} />
    {/if}
  {:else if craft.place === 'party'}
    {#if craft.step === 'before'}
      {#if !craft.can.length}<Button tinted label="Bake something" onclick={() => craft.go('bakery')} />{/if}
      <Button tinted={!!craft.can.length} icon="play" label="Start the movie" disabled={craft.busy} onclick={() => craft.begin()} />
    {:else if craft.step === 'over'}<Button tinted label="See what it left" disabled={craft.busy} onclick={() => craft.go('tonight')} /><Button label="To the shelf" disabled={craft.busy} onclick={() => craft.go('shelf')} />
    {:else}
      {#if craft.step === 'on' && craft.brings}<Button tinted label={craft.brings.place === 'bakery' ? 'Cut the cake' : 'Open it'} disabled={craft.busy} onclick={() => craft.serve()} />{/if}
      {#if craft.step === 'served'}{#each [['😂', 'Laugh'], ['😱', 'Scream'], ['❤️', 'Love it']] as [sign, label] (label)}<Button bare {sign} label={label!} onclick={() => craft.react()} />{/each}{/if}
      <Button icon="skip" label="To the credits" disabled={craft.busy} onclick={() => craft.credits()} />
    {/if}
  {:else if craft.place === 'shelf' && !craft.shelf.length}<Button tinted label="To the bakery" onclick={() => craft.go('bakery')} />
  {:else if craft.place === 'shelf'}<Button label="Take one to a party" disabled={!craft.can.length} onclick={() => craft.go('party')} />
  {/if}
{/snippet}

{#snippet blur()}<Edge at="right" shade shown={open} />{/snippet}

{#snippet watching()}
  <Stack gap="nest">
    <Text as="h2">{craft.place === 'brewery' ? 'What the night puts in it' : 'Watch something else'}</Text>
    <Stack>{#each craft.next as title (title.id)}<Card place="side" shape="wide" name={title.name} art={title.wide} caption line={craft.seen[title.id] ? `${title.line}, again` : title.line} action={{ icon: 'play', label: `Watch ${title.name}`, onclick: () => craft.watch(title) }} onclick={() => craft.watch(title)} />{/each}</Stack>
  </Stack>
{/snippet}
{#snippet having()}
  {#if craft.have.length}
    <Cells title={picking ? (craft.place === 'bakery' ? 'What goes in the cake' : 'What goes in the jar') : 'What you have'}>
      {#each craft.have.toReversed() as drop (drop.id)}{@const as = role(drop)}<Cell art={pictures.get(drop.what.id)} label={drop.what.name} line={`${said(drop.tag)}, ${drop.title}`} value={as} pressed={picking && as ? true : undefined} disabled={picking && craft.busy} onclick={picking ? () => craft.pick(drop) : undefined} />{/each}
    </Cells>
  {/if}
{/snippet}

{#snippet hub()}
  <Side {open} onclose={screen.narrow ? () => { shown = false; } : undefined} label="What you have">
    <Stack gap="section">
      <Text as="h2" role="title">Night {craft.night}</Text>
      {#if craft.place === 'party'}
        {#if craft.can.length && craft.step === 'before'}<Cells title="Bring something">{#each craft.can.toReversed() as made (made.id)}<Cell label={made.name} line={made.what} value={made.place === 'bakery' ? `${made.left} slices` : undefined} pressed={craft.brings === made} disabled={craft.busy} onclick={() => craft.bring(made)} />{/each}</Cells>{/if}
        <Cells title="At the table">{#each guests as { id, name, face } (id)}<Cell art={face} label={name} line={craft.step === 'before' ? 'Just got here' : craft.step === 'served' ? (craft.brings?.place === 'bakery' ? 'Has a slice' : 'Has a glass') : craft.step === 'on' ? 'Watching' : 'Still here'} />{/each}</Cells>
      {:else if craft.place === 'shelf' && craft.shelf.length}
        <Cells title="What you made">{#each craft.shelf as made, i (made.id)}<Cell label={made.name} line={made.what} value={made.place === 'bakery' ? `${made.left} slices` : made.left ? 'Full' : 'Empty'} pressed={craft.looks === i} onclick={() => craft.look(i)} />{/each}</Cells>
      {:else if later[craft.place]}{@render having()}
      {:else if craft.place === 'brewery' && craft.stood !== undefined}
        {#if craft.stood < 3}{@render watching()}{/if}
        <Cells title="In the jar">{#each craft.jar as drop (drop.id)}<Cell art={pictures.get(drop.what.id)} label={drop.what.name} line={`${said(drop.tag)}, ${drop.title}`} />{/each}</Cells>
      {:else}{@render having()}{@render watching()}{/if}
    </Stack>
  </Side>
{/snippet}

<Frame {stage} {bar} {blur} {hub} />
