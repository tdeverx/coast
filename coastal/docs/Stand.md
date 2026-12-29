# Stand

<!-- options: written by `bun run docs`, from the piece itself -->

Something an app draws itself, like a thing in 3D, over all of a `Studio` that has `fill`. Beside an open side it is as wide as what is left, so it can step back to fit there. It takes that size at once and then only moves along. It can leave for the whole screen: `lend` hands it to an element there, such as that of a `Stage`, and gives back what brings it home. So there is only ever one of it, and nothing is drawn twice. Glass does not look at it. It may change with every frame, and all glass on the screen would be drawn again each time.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `small` | `boolean` | `false` | It stands above its options, in a part of the screen. A `Studio` says so. |
| `aside` | `boolean` | `false` | The side is open beside it. |
| `dots` | `boolean` | `false` | The dots of a canvas behind it, from edge to edge. |
| `children` | `Snippet` | required | What is drawn. It fills what it is given, and sees by itself when that changes. |

<!-- /options -->

## Use

For what an app draws itself on a canvas of its own, like an award in 3D. It goes in a [Studio](Studio.md) with `fill`, and comes from `coastal/studio` like that.

```svelte
<script>import { Stand, Studio } from '../../coastal/studio'; let stand = $state();</script>

<Studio full fill id="award" title="Coin" {ground} {art} open={hub.open} {options} {onbeside}>
  {#snippet children(small)}<Stand bind:this={stand} {small} dots={ground.on === 'dots'} aside={hub.open && !screen.narrow}><Award /></Stand>{/snippet}
</Studio>
```

- What is in it fills it and is see-through where it draws nothing, so what the `Studio` stands on shows behind it.
- Hand it `small` from the `Studio`, and `aside` only where the side stands beside the page. Over the page there is nothing to make room for.
- A `Studio` with `fill` leaves its dots to what fills it, so give it `dots={ground.on === 'dots'}`, as with a [Flow](Flow.md).
- For the whole screen, put a [Stage](Stage.md) up with `draw={(node) => stand.lend(node)}`. The very same element goes there and comes home when the `Stage` is taken away. `stand.where()` says where it belongs on the screen, for one that flies back first.
- Glass does not look at it, so nothing that has to be read through glass goes in here.
