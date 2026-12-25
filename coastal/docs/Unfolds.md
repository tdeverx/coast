# Unfolds

<!-- options: written by `bun run docs`, from the piece itself -->

A row with something that opens right under it, in the page itself. What stands further down makes way, and the page goes along until all of it is in sight.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` |  | Which one is open. Another one takes its place. |
| `what` | `T \| undefined` | required | What is handed to `children`. Without it nothing is open. |
| `row` | `Snippet` | required | The row it opens under, a `Section`. |
| `children` | `Snippet<[what: T, here: boolean]>` | required |  |

<!-- /options -->

# Unfolds

## Use

Round a `Section`, for a row whose cards open right under it. Nothing covers the page: the rows below make way, and the page goes down until it is in sight.

```svelte
<Unfolds id={open?.id} what={open}>
  {#snippet row()}<Section title="New to you">…</Section>{/snippet}
  {#snippet children(film, here)}<Hero place="across" titles={[film]} covered={!here} />{/snippet}
</Unfolds>
```

Without `what` nothing is open and it takes no room. Give what is in it a button that closes it, and answer Escape.
