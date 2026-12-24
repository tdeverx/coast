# Bubble

<!-- options: written by `bun run docs`, from the piece itself -->

One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it. Yours holds a tint, that of someone else has their picture. What others feel about it comes up at its end, and the drop grows for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `line` | `ChatLine` | required |  |
| `first` | `boolean` | `true` | The first in a row from the same person, which has their picture. |
| `connected` | `boolean \| number` |  | One with the glass it came out of, or pulled away from it. |
| `pressed` | `boolean` |  | It is the one that is being answered. |
| `onjoin` | `() => void` |  | It has flowed back, and is out of sight. |
| `onclick` | `() => void` |  | Answers it with a reaction. |

<!-- /options -->

# Bubble

## Use

Something said, in a `Group` with the glass it comes out of. `Chat` does all of that, so this is only for a chat that stands somewhere else.

```svelte
<Group><Bubble line={{ id: '1', text: 'Lights off then', from: sol }} /></Group>
```

- Lines in a row from the same person stand `tight`, so they flow into one drop, and only the first has the picture. Between two people it is `gap`.
- It is as wide as what it says, up to what it stands in, and has the corner of the system however long that is.
- Its words keep all of the ink although it can be pressed, since they are there to be read.
- `signs` on a line come up inside it, at its end, and the glass grows for them.
