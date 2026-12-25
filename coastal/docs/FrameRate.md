# FrameRate

<!-- options: written by `bun run docs`, from the piece itself -->

For building, never for an app, so index.ts leaves it out. The frame rate now, and the longest pause of the last ten seconds. With `pauses`, also the worst pauses since the page opened and what ran in them. Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `pauses` | `boolean` | `false` | Writes down the worst pauses and what ran in them, for a freeze on a device no tool reaches. It times every frame's script, so only while looking for one. |

<!-- /options -->



## Use

While building, beside `Frame` and never in it. An app does not get it: `index.ts` leaves it out, so import the file itself.

```svelte
<script>import FrameRate from '../../coastal/tools/FrameRate.svelte';</script>
<Frame>…</Frame>
<FrameRate />
```

The rate is over the last second and stops at what the screen can show. The pause is the longest between two frames in the last ten seconds, and turns bright when it is long enough to see. After a freeze the rate is back within a second, so watch the pause.

With `pauses` it also keeps the four worst pauses of a quarter of a second or more since the page opened, each on a line above the rate: how long, when, how much of it was script in the frame before and in which call, and what the page saw meanwhile (scrolled, touched, resized, drawing lost). It is for a freeze on a phone in someone's hand, which no tool reaches. Little script in a long pause means the browser was busy, not the page. It stands in for the browser's `requestAnimationFrame` while it is there, so take it away again.
