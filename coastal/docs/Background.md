# Background

<!-- options: written by `bun run docs`, from the piece itself -->

What the thing in a `Studio` stands on, as lines for its options: the picture, a pattern, the dots of a canvas, or nothing. It is the same everywhere something is looked at.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `ground` | `Ground` | `$bindable(startGround)` | What it is now. Hand the same one to the `Studio`. |
| `start` | `Ground` | `startGround` | What it is until someone picks something else. |
| `arts` | `{ id: string; name: string; art: string }[]` |  | Pictures to pick from. Without these there is one, that of the thing itself. |

<!-- /options -->

# Background

## Use

Goes with a [Studio](Studio.md), in one of the groups of its options. Both hold the same `ground`.

```svelte
<script>import { Background, Studio, startGround } from '../../coastal/studio'; let ground = $state.raw(startGround);</script>

<Studio {ground} art={film.wide} …>
  {#snippet options()}<Cells title="Card"><Background bind:ground /></Cells>{/snippet}
  <Card … />
</Studio>
```

- The picture is that of the thing itself. Hand it `arts` for a choice of several, and look up `ground.art` for the `art` of the `Studio`. What has no picture gets `arts={[]}`, and starts on something else with `start`.
- A pattern shows best how glass bends and blurs, so it is what a piece of the kit starts on. Its colour, marks, light and spacing are lines that come along with it.
- The dots are those of a [Flow](Flow.md), drawn by [Dots](Dots.md). On a canvas that moves the marks of a pattern go along, and its light stays. On a dark side they would stop, so an app leaves its [Edge](Edge.md) out there, as with any canvas.
