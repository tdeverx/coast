# Dial

<!-- options: written by `bun run docs`, from the piece itself -->

A radio to tune: stations along one scale, and a needle that stays in the middle. Turned to one, it comes into its own size and its lines stand still. Between two there is only static. Drag it, flick it, press a station, or use the arrow keys.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `stations` | `Station[]` | required |  |
| `at` | `number` | `$bindable(0)` | Which one it is tuned to, counted from 0. |
| `onpick` | `(station: Station) => void` |  | A press on the one it is tuned to. |

<!-- /options -->

## Use

A concept, not approved. One on a page, for stations that belong next to each other. Drag it, flick it, press a station or use the arrow keys. Pressing the one it is tuned to calls `onpick`.

```svelte
<Dial label="Radio" {stations} bind:at onpick={(station) => play(station.id)} />
```
