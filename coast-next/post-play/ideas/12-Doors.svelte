<!-- 12. Three doors, and no more: the next one, something you are in the middle of, something new for you. The one you point at opens. Your stars wait at the foot. -->
<script module lang="ts">
  export const idea = { group: 'What comes next', name: 'Three doors', says: 'The next one, something you are in, something new. Point at a door and it opens. Stars at the foot.' };
</script>
<script lang="ts">
  import { Rating, Surface, Text } from '../../../coastal';
  import { Doors, type Now } from '../lib';
  let { now }: { now: Now } = $props();
</script>

<Doors {now} />
<div class="rate"><Surface material="glass" shape="round" fit><Text quiet>How was {now.it.name}?</Text><Rating label="Your rating" bind:value={now.stars} /></Surface></div>

<style>
  .rate { position: absolute; inset: auto 0 var(--space-edge); display: grid; justify-content: center; }
</style>
