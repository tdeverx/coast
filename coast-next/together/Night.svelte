<!-- An evening together, as the ticket it is everywhere. -->
<script lang="ts">
  import { Card, Stub } from '../../coastal';
  import { useCore } from '../core/core.svelte';
  import * as pool from '../row-styles/pool';
  import { and, facesOf, type Night } from './data';
  let { night }: { night: Night } = $props();
  const core = useCore(), title = $derived(night.thing.title!), open = () => core.open(title.id);
</script>

<Stub day={night.day} line={`With ${and(night.who)}`} faces={facesOf(night.who)} art={pool.wideOf(title)} onclick={open}><Card shape="wide" caption="inside" art={pool.wideOf(title)} name={title.name} line={pool.lengthOf(title)} onclick={open} /></Stub>
