# Veil

<!-- options: written by `bun run docs`, from the piece itself -->

A picture that holds something back until it is `open`: the `picture` of a `Card`. The card stays the same card, only what is on it changes. Seen from too near, in a sleeve with a few words on it, as the letters of a line, as the shape of a sound, with another picture on its back, run together with the ones beside it, under snow like a channel that is not tuned in yet, with what people felt along it, as nothing but its colours, or in an envelope.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required |  |
| `as` | `'close' \| 'sleeve' \| 'words' \| 'sound' \| 'turn' \| 'melt' \| 'snow' \| 'felt' \| 'through' \| 'stripes' \| 'letter'` | `'close'` | `close`: a small part of it, very large. `sleeve`: in a sleeve in its own colours. `words`: only through the letters of `text`. `sound`: only through bars as high as `peaks`. `turn`: what is on its `back`. `melt`: it runs over into the pictures on both sides. `snow`: under snow, as between two channels. `felt`: with what people felt standing along its foot, where in it they did. `through`: only through the letters of `text`, and nearer until it is all there. `stripes`: only its colours, from side to side. `letter`: in an envelope with `text` on it. |
| `open` | `boolean` | `false` | All of the picture is there. For a `turn`, its back. |
| `shape` | `'poster' \| 'wide' \| 'square'` | `'poster'` | The same as the card has. |
| `text` | `string` | `''` | What stands on a `sleeve`, one thing on each line, the line of `words`, a name to look `through`, what the `letter` is about, or what the back of a `turn` is called. |
| `back` | `string` |  | The other picture of a `turn`. |
| `peaks` | `number[]` | `[]` | How loud it is, one for each bar, from 0 to 1. |
| `felt` | `{ sign: string; at: number; many: number }[]` | `[]` | What was felt in it: `at` from its beginning to its end, from 0 to 1, by how `many`. |
| `at` | `[number, number]` | `[0.5, 0.5]` | Which part `close` shows, from the left and from the top, from 0 to 1. |

<!-- /options -->

## Use

A concept, not approved. The `picture` of a [Card](Card.md) that does not show all of itself at first.

```svelte
{#snippet picture()}<Veil as="words" shape="wide" art={film.wide} text="Keep the lamp lit." open={pointed} />{/snippet}
<Card shape="wide" caption name={film.name} line="1 hr 12 min in" {picture} onclick={open} />
```

- The page says when it is `open`: while it is pointed at for `words`, `sound`, `through` and `stripes`, after a press for `close`, `sleeve` and `letter`, and for a whole row at once for `turn` and `melt`.
- While it is shut and the name is a secret, give the card another `name`, no `action` and no `menu`, or they say it. Leave the `menu` out afterwards too: with one it is made anew, and nothing is seen of it opening.
- A finger points at nothing, so what only opens for a pointer has to say enough while it is shut.
- `melt` needs its neighbours in the same [Section](Section.md) to melt too.
- `snow` and `felt` are the same kind of concept: `snow` lies on it for as long as it is not `open`, `felt` jumps up while it is pointed at.
