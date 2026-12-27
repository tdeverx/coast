# Crate

<!-- options: written by `bun run docs`, from the piece itself -->

A crate of records to go through by hand. The one in front stands upright, the ones behind look out over it, and what someone has gone past lies tipped over in front. Drag, flick, press one behind, or use the arrow keys.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What is in it, for a screen reader. |
| `sleeves` | `Sleeve[]` | required |  |
| `at` | `number` | `$bindable(0)` | Which one stands in front, counted from 0. |
| `onopen` | `(sleeve: Sleeve) => void` |  | A press on the one in front. |
| `children` | `Snippet<[sleeve: Sleeve]>` |  | What to do with the one in front: a few `Button`s. |

<!-- /options -->

## Use

A concept, not approved. One on a page of music, to flip through what someone has. Drag it sideways, flick it, press a sleeve that looks out, or use the arrow keys. What to do with the one in front goes in as its children. For a row that is only looked over, a `Section` of `Card`s is quicker.

```svelte
<Crate label="Your records" {sleeves} bind:at onopen={(one) => open(one.id)}>
  {#snippet children(one)}<Button material="clear" icon="play" label="Play" onclick={() => play(one.id)} />{/snippet}
</Crate>
```
