# Stop

<!-- options: written by `bun run docs`, from the piece itself -->

One place on the line of `Stops`: when it is on the left, a dot on the line, and what stands there. The line runs on to the next one by itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` | required | For `at` of the `Stops`. |
| `says` | `string` |  | When it is, or was, in a word or two. |
| `passed` | `boolean` | `false` | It is behind you: its stretch of the line is lit and its dot is filled. |
| `by` | `'middle' \| 'top'` | `'middle'` | Where the dot stands: at the middle of what is there, or at its first line, for a name with more under it. |
| `close` | `boolean` | `false` | The next one belongs to it and stands closer. |
| `full` | `boolean` | `false` | Runs to both edges and has no dot: the line runs into it and out again. For the one you are at, as a `Hero`. |
| `joins` | `string` |  | A line of its own that comes in here from the side, in this colour, like another part of the world. What came along it stands in this stop. |
| `from` | `number` |  | Where it begins on the line of the bar at the foot, for a page that goes with one. |
| `to` | `number` | `from` | And where it ends. |
| `rail` | `string` |  | The `id` of the line it stands on, of the `rails` of the `Stops`. Without one it only stands beside them, like a heading. |
| `meets` | `string[]` |  | The lines that run into it here. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

One place on the line of [Stops](Stops.md).

```svelte
<Stop id="phase-one" says="2008" passed by="top">…</Stop>
```

`passed` lights the line up to there. With `full` it runs to both edges and has no dot, for the one someone is at. `joins` takes a colour: another line comes in from the side and into this one, for what came along with the next stop.
