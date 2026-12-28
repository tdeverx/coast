# VerseLine

<!-- options: written by `bun run docs`, from the piece itself -->

One line of a `Verse`. All of the ink while it is said, less of it the further away it is. A press goes there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `away` | `number` | required | How many lines it is from the one that is said now. |
| `onclick` | `() => void` |  | Go there. |

<!-- /options -->

## Use

Only in a [Verse](Verse.md), which says how far it is from now.

```svelte
<VerseLine text="The boats come in on borrowed light" away={0} onclick={() => seek(62)} />
```
