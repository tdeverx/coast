# Pick

<!-- options: written by `bun run docs`, from the piece itself -->

One thing out of a few, on the whole of its picture. Push it aside and the next one was beside it all along.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `ChartThing[]` | required | In the order they come up. |
| `at` | `number` | `$bindable(0)` | Which of them is in sight, counted from 0. |
| `label` | `string` | required | For a screen reader. |
| `turns` | `boolean` | `false` | It can be pushed aside, and the arrow keys go through them. Leave it out in a `Widget` that is pressed as a whole. |

<!-- /options -->

## Use

One suggestion at a time, like what to put on next. Each has the whole of the room for its picture. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget over name="Pick for me" says={things[at].name} note={things[at].line}><Pick bind:this={pick} turns {things} bind:at label="Pick for me" /></Widget>
```

- Its `Widget` is `over`: the picture is the widget, and the sentence stands on it. The picture darkens itself along the top for that.
- With `turns` someone pushes it aside for the next or the one before, a press goes on to the next, and the arrow keys walk through them. `pick.next()` does the same for a button beside it, and starts again after the last.
- On a wall, leave `turns` out: there the widget is pressed as a whole.
