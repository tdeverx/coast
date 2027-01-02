<!-- 25. What this one watch did to your numbers: how far into the show you are, the nights in a row, your week, and what it moved in your taste. Four numbers, said large, and nothing to do but read them. -->
<script module lang="ts">
  export const idea = { group: 'Keeping it', name: 'What that just did', says: 'What this one watch did to your numbers: the show, your nights in a row, your week, your taste.' };
</script>
<script lang="ts">
  import { Rating, Stack, Text } from '../../../coastal';
  import { Back, Next, Numbers, type Now } from '../lib';
  let { now }: { now: Now } = $props();
  const it = $derived(now.it);
</script>

<Back art={it.still} soft dark foot={false} />
<div class="page">
  <Numbers {now} />
  <div class="foot"><Stack across gap="nest"><Text quiet>Your stars count too</Text><Rating label="Your rating" bind:value={now.stars} /></Stack><Next {now} bare /></div>
</div>

<style>
  .page { position: absolute; inset: var(--top) var(--space-edge) var(--space-edge); display: grid; grid-template-rows: minmax(0, 1fr) auto; gap: var(--space-gap); }
  .foot { display: flex; align-items: center; justify-content: space-between; gap: var(--space-gap); }
</style>
