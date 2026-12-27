# VerseLine

<!-- options: written by `bun run docs`, from the piece itself -->

One line of a `Verse`. All of the ink while it is said, less of it the further away it is. A press goes there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `away` | `number` | required | How many lines it is from the one that is said now. |
| `size` | `'long' \| 'title'` | required |  |
| `onclick` | `() => void` | required |  |

<!-- /options -->

## Use

A concept, not approved. Only in a [Verse](Verse.md), which knows where each one stands.

```svelte
<VerseLine text="Morning on the slow harbour" away={0} size="long" onclick={() => (seconds = 0)} />
```
