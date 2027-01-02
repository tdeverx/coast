<!-- 23. The credits, made useful. Everyone in them is a face to press, and beside them stands what else of theirs is here to watch. The moment you wonder where you know someone from is this one. -->
<script module lang="ts">
  export const idea = { group: 'With other people', name: 'Credits you can use', says: 'Everyone in the credits is a face to press, with what else of theirs is here to watch.' };
</script>
<script lang="ts">
  import { Button, Card, Rating, Stack, Swap, Text } from '../../../coastal';
  import { Back, Next, shelf, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it), cast = $derived(it.faces.slice(0, 6));
  let at = $state(0);
  const who = $derived(cast[at]!), theirs = $derived(shelf.slice(at * 4 + 2, at * 4 + 7));
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Stack gap="nest"><Text quiet>The credits of {it.name}</Text><Text as="h2" role="hero">Where do you know them from?</Text></Stack>
  <div class="two">
    <div class="cast">{#each cast as { name, as, art }, i (name)}<Button size="large" wide material={i === at ? 'glass' : 'none'} pressed={i === at} label={name} hint={as} onclick={() => { at = i; }} />{/each}</div>
    <Swap id={who.name} what={who}>{#snippet children(who)}
      <Stack gap="gap">
        <div class="who"><Card shape="circle" art={who.art} name={who.name} /><Stack gap="nest"><Text as="h3" role="title">{who.name}</Text><Text quiet>{who.as} in {it.title.name}</Text><Stack across gap="nest"><Button size="small" icon="user" label="Their page" onclick={() => {}} /><Button size="small" material="none" icon="bell" label="Tell me when something new of theirs is here" onclick={() => {}} /></Stack></Stack></div>
        <Text quiet>{theirs.length} more of theirs are here, {at % 2 ? 'one' : 'two'} of them new to you</Text>
        <div class="row">{#each theirs as one (one.id)}<Card art={one.tall} name={one.name} onclick={() => {}} />{/each}</div>
      </Stack>
    {/snippet}</Swap>
  </div>
  <div class="foot"><Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /></Stack><Next {now} bare /></div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; gap: var(--space-gap); }
  .two { display: grid; grid-template-columns: var(--size-panel) minmax(0, 1fr); align-items: center; gap: var(--space-section); min-height: 0; }
  .cast { display: grid; gap: var(--space-nest); }
  .who { --size-card: var(--size-dial); display: flex; align-items: center; gap: var(--space-gap); }
  .row { display: flex; gap: var(--space-gap); overflow: hidden; }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
