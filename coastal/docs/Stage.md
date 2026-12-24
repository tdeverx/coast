# Stage

<!-- options: written by `bun run docs`, from the piece itself -->

One thing, the whole screen. The page underneath is out of sight and out of reach.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` |  | The picture on it. Another one comes up while the last goes. |
| `open` | `boolean` | `true` | Brings it in, and out again. What is on it goes out of focus and its picture gives way to the page. To see it come, make it closed first. |
| `ongone` | `() => void` |  | It is out of sight, so take it away. |
| `who` | `string` |  | For a screen where people pick who they are: the name of the one in use. The round picture with that name here is the one from the `Pill`, which flies over when it is `pressed`, and back. |
| `children` | `Snippet` |  |  |

<!-- /options -->

## Use

Goes in the stage layer, for a film or anything else that takes the whole screen.

```svelte
<Stage art={film} />
```

The bar and the hub sit over it, so hide the bar along with the film's controls.

To see it come, make it with `open` off and turn that on a moment later. To see it go, turn `open` off and take it away when `ongone` says so.

Where people pick who they are, `who` is the name of the one in use. The round picture with that name on the stage is then the same one as in the `Pill`: it flies over when the pill is `pressed`, and back into it when it no longer is.
