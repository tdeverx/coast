# Edge

<!-- options: written by `bun run docs`, from the piece itself -->

A strip of material along one edge of the screen, clear on the inside and strongest at the edge. Along the top or the foot it covers one control's strip, or as much as stands on it. Along a side it covers the column that stands there: the blur stays where it is and only gets stronger, while the dark slides in with the side.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'top' \| 'right' \| 'bottom' \| 'left'` | required |  |
| `shown` | `boolean` | `true` | Brings it in, and out again. |
| `rail` | `boolean` |  | For a side that has a `Rail`: while it is closed a sliver stays, and the rest comes to that. Says whether the rail is there. |
| `by` | `'slide' \| 'focus'` | `'slide'` | Along the top or the foot: slides in, or deepens where it is, for words that come into focus on it. The two are then one movement. |
| `shade` | `boolean` | `false` | Darkens along with the blur, for text to stand on. |
| `further` | `boolean` | `false` | Along a side whose `Side` has its `half` out: the blur and its dark begin a column further in, on the same curve, so the half stands on what the side stood on, and the side on all of it. Without it they end where they always do, and the half stands on the page as it is. |
| `above` | `boolean` | `false` | For what stands above the player, along the bottom. |
| `within` | `boolean` | `false` | It stands along the top or the foot of something smaller than the screen, like a strip or a panel. There it is as high as `stands` says and no wider than that, so a `falloff` runs out in it, over the room beside one control. |
| `stands` | `number` | `0` | How high what stands on it is, in px, when that can be more than one control. |
| `art` | `string` |  | A picture that comes up out of the edge, under the blur. |
| `falloff` | `'top' \| 'right' \| 'bottom' \| 'left'` |  | The side its opacity falls off to, on the curve of the blur, for a strip that ends in the middle of the screen. It runs that much wider there, so what stands on it keeps the full blur. |

<!-- /options -->

## Use

As the ground a `Side` or a `Caption` stands on, and for what scrolls under the ends of a side. A page has none of its own, and neither has the search.

```svelte
<Edge at="right" shown={hub} shade />
```

Where a strip ends in the middle of the screen, `falloff` names that side, so it never ends in a line. The shade does not fall off with it, so use the two together only on a full side.

`within` is for the ends of something smaller than the screen, like a strip or a panel that scrolls. There it is as high as `stands` says and no wider than what it stands in, which also cuts it off at its corners. Together with `falloff` it runs out inside that, over the room beside one control.

It goes on past the screen by `--space-section`, as do the side, the stage and the dimming, and the glass draws the page further out still. So a blur has something real to blur right up to the edge, and nothing has to be set for it. Its curve is complete at the edge of the screen and stays full past it, so a sliver and a whole side both follow all of the same curve in sight.

To make something with its own shape out of the same blur, use `<Surface material="blur">`.

Under a `Caption` it comes `by="focus"`, in place and in unison with the words, and it takes `stands` and `art` from the note being said. A picture comes up on the same curve as the blur and never gets brighter than text can stand on.

Behind a side that has a [Rail](Rail.md), `rail` says whether that is there. While the side is closed a sliver of the strip stays, as wide as the ones along the top and the foot, and it widens into the whole as the side opens. It has no dark of its own, also with `shade`, and comes up over half of its width, so it never begins in a line. Such a strip follows a trailer on the page, which the others do not.

Behind a side with its `half` out, `further` moves the whole curve one column in: the half then stands on the blur and the dark the side stood on, and the side on all of both. The stretch between is flat and as wide as a panel and a gap, and the page left of the half stays as clear as it was left of the side. It moves there with the half, on push. Without it the half stands on the page as it is, and only what is glass in it keeps the page back.
