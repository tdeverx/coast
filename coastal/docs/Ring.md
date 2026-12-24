# Ring

<!-- options: written by `bun run docs`, from the piece itself -->

How far along something is, as a line round the control or the picture it stands on. Or how long it is still there, as a line that runs out.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `done` | `number` |  | From 0 to 1. |
| `ends` | `Ends` |  | When it goes, and how long that takes in all. The line is whole at first and gone by then. |

<!-- /options -->

## Use

Inside something with a place of its own, one control big. `Note` puts it round its picture.

```svelte
<Ring done={0.6} />
```

With `ends` it counts down: whole at first, and gone when the time is up. `Note` puts that round an action that `runs`, like Undo.
