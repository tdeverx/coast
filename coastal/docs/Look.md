# Look

<!-- options: written by `bun run docs`, from the piece itself -->

How a picture answers and says that it is picked, whatever its shape. Pointed at, a sheet of glass eases in over it while the others beside it step back, and one in black and white shows its colours. Held down, the glass gets stronger. Picked, it frosts over and holds a tick. A `Card` stands its picture in one. So does anything smaller, so a face in a list and a poster on a page are one family.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` |  |
| `small` | `boolean` | `false` | It stands in a line. There it only steps back, and the line itself answers: the rim of the glass would be most of the picture. |
| `large` | `boolean` | `false` | As large as a panel. The name in its foot is a title there, and the line under it always stays. |
| `across` | `boolean` | `false` | As wide as what it stands in. |
| `beside` | `boolean` | `false` | A panel of messages stands beside the name in the foot. |
| `near` | `boolean` | `false` | Pointed at, or reached by keyboard. |
| `held` | `boolean` | `false` |  |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at, so this one steps back. |
| `inside` | `boolean` | `false` | Its name stands in the foot of the picture, over any glass. The line under it comes up when it is pointed at. |
| `name` | `string` |  |  |
| `logo` | `string` |  | Its name as a picture, for a large one. |
| `line` | `string` |  |  |
| `raised` | `boolean` | `false` | What is in the foot of a large one stands above a button there. |
| `clears` | `boolean` | `false` | Something comes up in its middle once it is pointed at, so the letter, name or icon that stands there without a picture makes way. |
| `hushed` | `boolean` |  | What is in the foot steps aside, with its dark. Leave it out for one that never does. |
| `onroom` | `(px: number) => void` |  | How much of a large one is free above what is in its foot, in px. |
| `onclear` | `() => void` |  | The glass over it has gone, the last of it too. |
| `children` | `Snippet` | required | The picture: a `Media`. |

<!-- /options -->

## Use

[Card](Card.md) stands its picture in one, on a page and in a line.

When a pointer approaches, only the parts that respond follow it. The picture does so when it clears, and a second line in the foot does so when it appears.

```svelte
<Look shape="circle" near={over} {picked}><Media name="June" art={june.face} shape="circle" /></Look>
```

- `large` makes the name in its foot a title, or its `logo`, and keeps the line under it. A large [Card](Card.md) uses it.
- With `beside` the name leaves a panel free for messages. In a narrower card the messages use the room above the name instead.
- `hushed` takes the words in its foot and the shade behind them away, for a trailer that plays in it.
- Give it the shape of the `Media` in it, so the glass follows the picture.
- `picked` is only there while someone picks several: with `false` it steps back, with `true` it frosts over.
