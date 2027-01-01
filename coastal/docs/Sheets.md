# Sheets

<!-- options: written by `bun run docs`, from the piece itself -->

Whole pages on cards over the page, one in the middle and the ones before and after it at its sides. It opens out of what was pressed, a swipe or an arrow key brings the next one, and it goes back to where that one stands on the page. What is on a card is any `Page`, which takes its size from the card and scrolls in it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What all of them belong to, for a screen reader. |
| `count` | `number` | required | How many there are. Only the one in the middle and those beside it are drawn. |
| `at` | `number` | `$bindable(0)` | The one in the middle, counted from 0. A swipe changes it too. |
| `open` | `boolean` | required | While it goes back it is still drawn, until `ongone`. |
| `covered` | `boolean` | `false` | Something else has the whole screen, over all of this. |
| `from` | `() => Element \| undefined` |  | Where the one in the middle stands on the page, asked when it opens and when it goes back. Without it, it comes and goes in place. |
| `ongone` | `() => void` |  |  |
| `onclose` | `() => void` | required | Someone wants the page back: with the button, with Escape or with a press beside the cards. |
| `children` | `Snippet<[at: number, front: boolean]>` | required | Draws one, and hears whether it is the one in the middle. The others are only to look at. |

<!-- /options -->

## Use

Goes in the stage layer, for one of several things someone pressed on a page, like an episode in the row of its show. The page stays where it is behind it, dark and out of reach.

```svelte
<Sheets label="Episodes" count={episodes.length} bind:at open={!!asked} from={() => row.stands(at)} onclose={close} ongone={forget}>
  {#snippet children(at, front)}<Page {hero}>…</Page>{/snippet}
</Sheets>
```

What is on a card is the same [Page](Page.md) that has the whole screen elsewhere, with its [Hero](Hero.md) and its rows. On a card both take their size from that, and the card scrolls in place of the window. So nothing is drawn a second way for it.

- Take it away when `ongone` says so, or nobody sees it go back.
- Only the card in the middle and the two beside it are drawn, so there may be hundreds. Those beside it come once the one in the middle is there.
- `front` is for what only one of them may do: play a trailer, or say what goes along at the foot of the screen. The others are to look at, and a press on one brings it to the middle.
- A picture that gives something away is `sealed` in the hero until its card is in the middle.
- `from` is asked again when it goes back. Bring the row behind it along with `at`, so each card goes back to its own place.
- A finger, a trackpad, a wheel turned sideways and the arrow keys all go one on. Escape, the button and a press beside the cards close it.
- The bar at the top makes way for its button, so hide that along with it. The pill and what goes along at the foot can stay: the cards keep clear of both.
