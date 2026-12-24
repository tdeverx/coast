# Bubble

<!-- options: written by `bun run docs`, from the piece itself -->

One thing someone said, in a drop of glass. It stands in a `Group`: it splits off from the glass it was said in, and flows back into it. Whoever said it stands at the edge the chat stands at, so all heads are under each other, and yours holds a tint besides. What others feel about it comes up at the other end, and the drop grows for it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `line` | `ChatLine` | required |  |
| `you` | `Who` |  | You, for the picture beside what you said. |
| `at` | `'left' \| 'right'` | `'left'` | The side the pictures stand at, which is the one the chat stands at. |
| `away` | `number` | `0` | How far it is on its way out of sight, from 0 to 1. What is in it goes out of focus with that. |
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

- Lines in a row from the same person stand `tight`, so they flow into one drop. Between two people it is `gap`.
- `at` is the side the chat stands at. The picture stands there and reactions at the other end. Without `you` your own lines have none.
- `away` takes what is in it out of focus. The glass itself runs out in a `Fade` round the whole `Group`.
- It is as wide as what it says, up to what it stands in, and has the corner of the system however long that is.
- Its words keep all of the ink although it can be pressed, since they are there to be read.
- `signs` on a line come up inside it, opposite the picture, and the glass grows for them.
