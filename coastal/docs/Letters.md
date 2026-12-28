# Letters

<!-- options: written by `bun run docs`, from the piece itself -->

A long list with its letters along the right side. Press one, or draw a finger over them, and the list is there. They stay in sight for as long as the list is.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `marks` | `{ id: string; says: string }[]` | required | Everything there is to go to, in its order. `says` is at most three signs. |
| `onto` | `(id: string) => void` | required | Goes there. |
| `children` | `Snippet` | required | The list. |

<!-- /options -->

## Use

Not approved by itself, made for the library. Round a list that is sorted by something short: letters, years, stars.

```svelte
<Section title="Movies" list="whole"><Letters label="Go to a letter" {marks} onto={(id) => list?.show(id)}><Lazy bind:this={list} {items} {key}>…</Lazy></Letters></Section>
```

- With more of them than fit it shows some, spread over all. A finger between two finds the ones between.
- It goes there at once. A list this long would only race past.
