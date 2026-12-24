# Scrubber

<!-- options: written by `bun run docs`, from the piece itself -->

Where something is, on one line from its start to its end. Press or drag along it to go somewhere else.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What it is the time of, for a screen reader. |
| `at` | `number` | required | Where it is, in seconds. |
| `length` | `number` | required | How long it is, in seconds. |
| `onseek` | `(seconds: number) => void` | required | Hears where to go, once it is let go. |
| `moving` | `number` | `$bindable()` | Where it is being dragged to, in seconds, to say it somewhere. Nothing while nobody drags. |

<!-- /options -->

## Use

In a player, over its controls. It moves only when `at` does, so the app says where it is.

```svelte
<Scrubber label="Night Ferry" at={1710} length={6840} onseek={go} bind:moving />
```

- Nothing jumps while it is dragged: `onseek` hears once, when it is let go. Until then `moving` says where that would be.
- The arrow keys go 10 seconds, Page Up and Page Down a minute, Home and End to either end.
