# FrameRate

<!-- options: written by `bun run docs`, from the piece itself -->

For building, never for an app, so index.ts leaves it out. The frame rate now, and the longest pause of the last ten seconds. Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.

No options.

<!-- /options -->



## Use

While building, beside `Frame` and never in it. An app does not get it: `index.ts` leaves it out, so import the file itself.

```svelte
<script>import FrameRate from '../../coastal/tools/FrameRate.svelte';</script>
<Frame>…</Frame>
<FrameRate />
```

The rate is over the last second and stops at what the screen can show. The pause is the longest between two frames in the last ten seconds, and turns bright when it is long enough to see. After a freeze the rate is back within a second, so watch the pause.
