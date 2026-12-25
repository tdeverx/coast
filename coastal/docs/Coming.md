# Coming

<!-- options: written by `bun run docs`, from the piece itself -->

What someone asked for, and how far it has come. What is here is its whole picture. What is on its way is clear as far as it has arrived, and the rest of it waits under the light that passes through everything that is still coming.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `Asked[]` | required | What is here first. Four fill it. |
| `on` | `number` |  | The one that is chosen, counted from 0. |
| `onpress` | `(at: number) => void` |  | One was pressed. |

<!-- /options -->

## Use

For the question whether what you asked for has arrived. It grew out of the light that passes through whatever waits in For You. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget bare name="On its way" says={things[on].name} note={line}><Coming {things} {on} onpress={(at) => (on = at)} /></Widget>
```

- `here` is from 0 to 1. A picture fills from its foot, so one that is half here is clear in its lower half.
- The light only passes while it is in sight, and not for someone who asked for less movement.
