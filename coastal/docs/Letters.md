# Letters

<!-- options: written by `bun run docs`, from the piece itself -->

A long list with its letters along the right side, as a small upright `Segmented`. Press one, or draw a finger over them, and the list is there. They are only there while the list scrolls or a hand is near, and show where in it someone is.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `marks` | `{ id: string; says: string; none?: boolean }[]` | required | Everything there is to go to, in its order. `says` is at most three signs. With `none` nothing does, and it cannot be chosen. |
| `at` | `string` |  | Where the list is. |
| `onto` | `(id: string) => void` | required | Goes there. |
| `children` | `Snippet` | required | The list. |

<!-- /options -->

## Use

Picked on 28 December 2026: every letter, and only while someone scrolls. Round a list that is sorted by something short: letters, years, stars.

```svelte
<Section title="Movies" list="whole"><Letters label="Go to a letter" {marks} {at} onto={(id) => list?.show(id)}><Lazy bind:this={list} {items} {key} onat={(id) => (at = id)}>…</Lazy></Letters></Section>
```

- It is a [Segmented](Segmented.md), `upright`, `small` and `live`, and nothing of its own.
- `onat` of the [Lazy](Lazy.md) says where the list is, so the glass goes along while it scrolls.
- With less room the letters stand closer, and where even that is not enough they flow under the glass.
- `none` is for a letter with nothing under it: it stays in its place, so the others are where someone expects them, but a hand goes past it.
- It goes there at once. A list this long would only race past. What stands there may still have to come.
- They come as the list scrolls or as a hand comes near, stay for as long as the keyboard is on them, and leave again on their own, so a page at rest is only its pictures.
