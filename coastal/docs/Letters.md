# Letters

<!-- options: written by `bun run docs`, from the piece itself -->

A long list with its letters along the right side, as a small upright `Segmented`. Press one, or draw a finger over them, and the list is there. They stay in sight for as long as the list is, and show where in it someone is.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `marks` | `{ id: string; says: string; name?: string; many?: number; none?: boolean }[]` | required | Everything there is to go to, in its order. `says` is at most three signs, `name` is all of it, `many` how many stand there. With `none` nothing does, and it cannot be chosen. |
| `at` | `string` |  | Where the list is. |
| `onto` | `(id: string) => void` | required | Goes there. |
| `few` | `boolean` | `false` | Only a few at once, and they flow under the glass. That also happens where there is no room for all. |
| `hides` | `boolean` | `false` | Only there while the list scrolls or a hand is near. |
| `large` | `boolean` | `false` | While a hand is on them, the one it is at stands beside them, large. |
| `children` | `Snippet` | required | The list. |

<!-- /options -->

## Use

Not approved by itself, made for the library. Round a list that is sorted by something short: letters, years, stars.

```svelte
<Section title="Movies" list="whole"><Letters label="Go to a letter" {marks} {at} onto={(id) => list?.show(id)}><Lazy bind:this={list} {items} {key} onat={(id) => (at = id)}>…</Lazy></Letters></Section>
```

- It is a [Segmented](Segmented.md), `upright`, `small` and `live`, and nothing of its own.
- `onat` of the [Lazy](Lazy.md) says where the list is, so the glass goes along while it scrolls.
- With less room the letters stand closer, and where even that is not enough they flow under the glass.
- `none` is for a letter with nothing under it: it stays in its place, so the others are where someone expects them, but a hand goes past it.
- It goes there at once. A list this long would only race past. What stands there may still have to come.
- `few`, `hides` and `large` are three ways to look, to pick from. What is not picked goes.
