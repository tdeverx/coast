# Widget

<!-- options: written by `bun run docs`, from the piece itself -->

One picture of something, on the glass every panel has, with one sentence about it. No heading, no legend and no buttons: whatever is pointed at changes the sentence.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | What it is, for a screen reader. |
| `says` | `string` |  | The start of the sentence: a number, a day, a place. |
| `note` | `string` |  | The rest of it. |
| `round` | `boolean` | `false` | It is a circle, so the sentence stands beside it, at the foot. |
| `bare` | `boolean` | `false` | It has a shape of its own, like a record, so there is no glass round it. |
| `large` | `boolean` | `false` | For a page that is about it: the sentence is bigger. |
| `live` | `boolean` | `false` | Not one of many to press, but the thing itself: a finger can draw along it, the arrow keys walk over it, and a press is one on a mark. |
| `at` | `number` |  | The mark that is chosen now, as its `data-i` says. |
| `from` | `number` | `0` | The first and the last mark, for the arrow keys. |
| `to` | `number` |  |  |
| `onat` | `(at: number \| undefined) => void` |  | Hears which mark is pointed at, or that none is. |
| `onpress` | `(at: number \| undefined) => void` |  | Hears a press, and on which mark that was. |
| `children` | `Snippet` | required | The chart. It fills the room it is given. |

<!-- /options -->


## Use

Everything on a [Wall](Wall.md), and a chart that stands alone on a page or in a side. It has no heading, no legend and no buttons: `says` and `note` are one sentence, and whatever is pointed at changes it. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget name="Your time" says="9h 40m" note="this week" at={day} onat={(to) => (day = to)} onpress={open}><Bars {bars} on={day} /></Widget>
```

- `round` is for a circle, so the sentence stands beside it. `bare` is for what has a shape of its own, like a record: no glass round it.
- On a wall it is one thing to press, and a mouse can point at its marks. `live` is the thing itself, alone: a finger draws along it, the arrow keys walk from `from` to `to`, and it reads its sentence out.
- With `large` and `live` it is what a page is about, and as high as two cards.
- A chart of your own works in it too: it fills the room it gets, and every mark says its number in `data-i`.
