# Edge

<!-- options: written by `bun run docs`, from the piece itself -->

A strip of material along one edge of the screen, clear on the inside and strongest at the edge. Along the top or the foot it covers one control's strip, or as much as stands on it. Along a side it covers the column that stands there: the blur stays where it is and only gets stronger, while the dark slides in with the side.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `at` | `'top' \| 'right' \| 'bottom' \| 'left'` | required |  |
| `shown` | `boolean` | `true` | Brings it in, and out again. |
| `rail` | `boolean` |  | For a side that has a `Rail`: while it is closed a sliver stays, and the rest comes to that. Says whether the rail is there. |
| `sliver` | `boolean` |  | Along the top or the foot: the very sliver a side with a `Rail` leaves while it is closed, turned to that edge. Its blur comes up over half of itself, and what scrolls away under it runs out into the page on the same curve, as in that `Rail`, whatever blur there is. |
| `by` | `'slide' \| 'focus'` | `'slide'` | Along the top or the foot: slides in, or deepens where it is, for words that come into focus on it. The two are then one movement. |
| `shade` | `boolean` | `false` | Darkens along with the blur, for text to stand on. |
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

For a header that something scrolls under, like the hours of a `Guide`, `sliver` turns that same sliver to the top or the foot. What goes under it runs out into the page on the curve of the blur, as in the list of a `Rail`, so words can stand on it whichever blur someone chose.

To make something with its own shape out of the same blur, use `<Surface material="blur">`.

Under a `Caption` it comes `by="focus"`, in place and in unison with the words, and it takes `stands` and `art` from the note being said. A picture comes up on the same curve as the blur and never gets brighter than text can stand on.

Over all of a phone there is twice the shade, so the words of the page behind it never run through those of the side.

Behind a side that has a [Rail](Rail.md), `rail` says whether that is there. While the side is closed a sliver of the strip stays, as wide as the ones along the top and the foot, and it widens into the whole as the side opens. It has no dark of its own, also with `shade`, and comes up over half of its width, so it never begins in a line. Such a strip follows a trailer on the page, which the others do not. With `blurs.progressive` off the strip is one plain blur under the same fade, and one with a `falloff` has none, since what scrolls away there fades. With no blur at all (`blurs.none`, see [Surface](Surface.md)) the sliver gets a dark of its own on the same curve, and hands over to that of the side as it opens. The dark of the side itself is then all the words have to stand on, so it runs out beside the column and is even under all of it.
