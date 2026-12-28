<!--
  A page of rows: what stands on top, what the page always has, and then rows for as long as there are any.
  For You and every Discover are this page with other rows in it, and so can be any page that is about one thing and what belongs to it.
-->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { Page } from 'coastal';
  import type { Known } from './card/known.svelte';
  import Rows from './for-you/Rows.svelte';
  import type { Fixed } from './for-you/spread';
  import type { Visit } from './for-you/visit.svelte';
  let { hero, above, visits = [], known, first, has, below }: {
    /** What stands on top. */
    hero?: Snippet;
    /** What always stands above the rows, like what someone is in the middle of. */
    above?: Snippet;
    /** The rows, one visit after the other. Each asks for what it shows as someone comes near. */
    visits?: Visit[];
    known?: Known;
    /** Draws the rows only this page has, and says which of them have something. */
    first?: Snippet<[Fixed]>; has?: (one: Fixed) => boolean;
    /** What stands after the rows, once they are through. */
    below?: Snippet;
  } = $props();
</script>

<Page {hero}>
  {@render above?.()}
  {#each visits as visit (visit)}<Rows {visit} {known} {first} {has} />{/each}
  {@render below?.()}
</Page>
