<!-- 27. One question: more of this, or something else? Five steps from the same world to the very opposite, and the row changes with each. The next episode is simply the first step. -->
<script module lang="ts">
  export const idea = { group: 'Wilder', name: 'More of this, or something else', says: 'Five steps from the same world to the very opposite. The row changes with each.' };
</script>
<script lang="ts">
  import { Button, Card, Rating, Segmented, Stack, Swap, Text } from '../../../coastal';
  import { Back, picks, saga, shelf, type Now, type Title } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
  const steps: { value: string; label: string; says: string; list: Title[] }[] = [
    { value: 'same', label: 'More of this', says: 'The next one, and the world it belongs to', list: saga },
    { value: 'mood', label: 'Same mood', says: 'Strange, a little sad, and funny about it', list: shelf.slice(28, 36) },
    { value: 'near', label: 'Near it', says: 'What people who love this put on after it', list: picks },
    { value: 'change', label: 'A change', says: 'Nothing with capes, time or the end of the world', list: shelf.slice(6, 14) },
    { value: 'else', label: 'Something else entirely', says: 'As far from this as your taste goes', list: shelf.slice(38, 46) },
  ];
  let step = $state('same');
  const here = $derived(steps.find(({ value }) => value === step)!);
</script>

<Back art={step === 'same' ? it.next.art : it.still} soft={step !== 'same'} dark foot={false} />
<div class="page">
  <Stack gap="gap"><Stack gap="nest"><Text quiet>After {it.name}</Text><Text as="h2" role="hero">More of this, or something else?</Text></Stack>
    <div class="steps"><Segmented label="How far from it" options={steps.map(({ value, label }) => ({ value, label }))} value={step} onchange={(to) => { step = to; }} /></div>
  </Stack>
  <Swap id={step} what={here}>{#snippet children(here)}
    <Stack gap="gap"><Text quiet>{here.says}</Text>
      <div class="row">
        {#if here.value === 'same'}<div class="first"><Card shape="wide" size="large" art={it.next.title.wide} logo={it.next.title.logo} name={it.kind === 'episode' ? it.next.name : it.next.title.name} line="{it.next.why}. {now.starts}" leads={{ icon: 'play', label: 'Play now', onclick: now.again }} onclick={now.again} /></div>{/if}
        {#each here.list.filter(({ id }) => id !== it.next.title.id && id !== it.title.id) as one (one.id)}<Card art={one.tall} name={one.name} onclick={() => {}} />{/each}
      </div>
    </Stack>
  {/snippet}</Swap>
  <Stack across gap="nest"><Text quiet>{it.name}</Text><Rating label="Your rating" bind:value={now.stars} /><Button size="small" material="none" icon="close" label="Nothing more tonight" onclick={now.again} /></Stack>
</div>

<style>
  .page { position: absolute; inset: var(--top) 0 var(--space-edge) var(--space-edge); display: grid; align-content: space-between; gap: var(--space-gap); }
  .steps { max-width: calc(100% - var(--mini) - 2 * var(--space-edge)); }
  .row { display: flex; align-items: end; gap: var(--space-gap); overflow: hidden; }
  .first { flex: none; }
</style>
