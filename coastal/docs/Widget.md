# Widget

<!-- options: written by `bun run docs`, from the piece itself -->

One picture of something with one sentence about it, and the sentence always stands in the same place: top left, as far in as text stands in any glass. No heading, no legend and no buttons: whatever is pointed at changes the sentence. It stands on the glass every panel has, unless it has a shape of its own.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | What it is, for a screen reader. |
| `says` | `string` |  | The start of the sentence: a number, a day, a place. |
| `note` | `string` |  | The rest of it. |
| `round` | `boolean` | `false` | It is a circle: as big as fits under the sentence, or beside it where the widget is wide. |
| `bare` | `boolean` | `false` | It has a shape of its own, like a record, so there is no glass round it and all of the room is its own. The sentence stands where it does on glass. |
| `over` | `boolean` | `false` | It is a picture as big as the widget, and its own ground: no glass, and the sentence stands on it. The picture darkens itself there. |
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

- `round` is for a circle: it stands under the sentence, and beside it where the widget is wide. `bare` is for what has a shape of its own, like a record: no glass round it. `over` is for a picture that is the whole widget.
- On a wall it is one thing to press, and a mouse can point at its marks. `live` is the thing itself, alone: a finger draws along it, the arrow keys walk from `from` to `to`, and it reads its sentence out.
- With `large` and `live` it is what a page is about, and as high as two cards.
- A chart of your own works in it too: it fills the room it gets, and every mark says its number in `data-i`.

## The family

Every widget keeps these, so that many of them read as one thing. A new chart keeps them too.

- **One sentence, one place.** `says` and `note`, top left, as far in as text stands in any glass. Nothing else is written on a widget but what a mark needs to be read: a weekday, a month, an hour.
- **Pictures or ink, never a colour of its own.** A mark that is big enough for a picture is a picture: a bar, a part, a day in a run, a pick. A mark that is too thin for one is ink: the hours of a clock, a groove, a ring, a day of the year, a bar of a plan. No chart brings a hue.
- **One way to say which.** What is chosen or today is whole, or has the ink's line round it. Everything else goes under the shade. What has nothing in it is the quiet fill.
- **One way to stand on glass.** A chart keeps the nest's distance from the glass, and its corners follow the glass's own corner. What has a shape of its own (`bare`) or is a picture (`over`) takes the place of the glass and all of its room, and never stands on glass as well.
- **Three sizes from one unit.** Small is half a panel, wide is a whole one, big is a whole one and as high as it is wide. A small one that is `bare` stands alone, without its sentence.
- **Still until it is pointed at.** Nothing moves by itself. Pointing changes the sentence, a press opens what it is about.

A few widgets break the last rule in one way, on purpose: [Around](Around.md), [Said](Said.md), [Fits](Fits.md), [Coming](Coming.md), [Both](Both.md) and [Then](Then.md) hold a few things to press instead of being one thing to press, because each is something to do and not something to read. They leave `onpress` off their `Widget`, and what they hold is a [Shot](Shot.md), a face or glass. Everything else of the family holds for them, and they are as still as the others until someone touches them. Only the light on what is still coming in `Coming` moves by itself.
