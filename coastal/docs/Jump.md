# Jump

<!-- options: written by `bun run docs`, from the piece itself -->

A button at one end of the line of a bar, a jump back or on. It has no room until someone is at the line, and then the line makes some.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `shown` | `boolean` | required |  |
| `off` | `boolean` | `false` | Something lies over it for now: it keeps its room and cannot be pressed. |
| `round` | `boolean` | `false` | Its button is one of glass, which is seen as far as its edge. |
| `gone` | `() => void` |  | Hears when it is all the way in again. |
| `children` | `Snippet` | required | A bare `Button`, without glass unless it is `round`. |

<!-- /options -->



## Use

One at each side of an [Along](Along.md), in a row. Show them while a pointer is at the line or at one of them, and always for a finger.

```svelte
<Jump shown={near}><Button bare material="none" icon="rewind" label="Back 10 seconds" onclick={back} /></Jump>
```
