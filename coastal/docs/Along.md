# Along

<!-- options: written by `bun run docs`, from the piece itself -->

The middle of a bar that goes along something: what it is and where, over the line. One piece, so every bar is the same.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string` | required | Another one comes into focus in its place. |
| `name` | `string` | required |  |
| `line` | `string` |  | What is said about it, where there is room. |
| `at` | `string` | required | Where it is. |
| `rest` | `string` | required | And what is left. |
| `ends` | `string` |  | And when that is over. The first thing to go where there is little room. |
| `over` | `boolean` | `false` | It stands over the buttons, as on a phone, and not between them. |
| `children` | `Snippet` |  | The line: a `Scrubber`, `tall`. |

<!-- /options -->



## Use

The [Controls](Controls.md) draw it, for what plays and for what a page goes along. There is only one such bar.

```svelte
<Along id="night-ferry" name="Night Ferry" line="Fog" at="28:30" rest="−1:25:30"><Scrubber tall {label} {at} {length} onseek={go} /></Along>
```
