# FrameRate

<!-- options: written by `bun run docs`, from the piece itself -->

The frame rate now, and the longest pause of the last ten seconds. For building, so index.ts leaves it out. An app has it only as a setting someone turns on for themselves. With `all`, every number there is, each with a colour for how bad it is. With `pauses`, also the worst pauses since the page opened and what ran in them. Put it next to Frame and not in it. The glass redraws for anything that changes inside Frame, and this changes all the time.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `all` | `boolean` | `false` | Every number, coloured by how bad it is: frames, pauses, glass, requests, pictures and the film that plays. |
| `pauses` | `boolean` | `false` | Writes down the worst pauses and what ran in them, for a freeze on a device no tool reaches. It times every frame's script, so only while looking for one. |

<!-- /options -->



## Use

Beside `Frame` and never in it. `index.ts` leaves it out, so it comes from `coastal/tools`. An app gets it only as a setting someone turns on for themselves, and loads it only then.

```svelte
<script>import { FrameRate } from 'coastal/tools';</script>
<Frame>…</Frame>
<FrameRate />
```

The rate is over the last second and stops at what the screen can show. The pause is the longest between two frames in the last ten seconds, and turns bright when it is long enough to see. After a freeze the rate is back within a second, so watch the pause.

With `all` every number stands in the bottom left corner, each with a Dot. Green is fine, yellow wants a look, red is felt. It is for watching a device for longer, so the pointer goes through it.

| Number | Green up to | Yellow up to |
| --- | --- | --- |
| Frames a second | 90% of what the screen shows, or more | 60%, or more |
| Slowest frame, 5 s | 2.2 pictures of the screen | 3.5 pictures, or 50 ms |
| Pauses over 50 ms, 10 s | none | two, of at most 100 ms |
| Glass redrawn in one frame | 6 | 14 |
| Glass, on the page | a quarter of a picture on average, 60% at most | half on average, all of it at most |
| Slowest request, 10 s, until it answers | 500 ms | 2 s |
| Pictures of this page | 10 MB | 25 MB |
| Video | 1% dropped, 10 s ahead | 5% dropped, 3 s ahead |

A page at rest draws no glass, and that is green. The limits are in `tools/severity.ts` and nowhere else.

With `pauses` it also keeps the four worst pauses of a quarter of a second or more since the page opened, each on a line above the rate: how long, when, how much of it was script in the frame before and in which call, and what the page saw meanwhile (scrolled, touched, resized, drawing lost). It is for a freeze on a phone in someone's hand, which no tool reaches. Little script in a long pause means the browser was busy, not the page. It stands in for the browser's `requestAnimationFrame` while it is there, so take it away again.
