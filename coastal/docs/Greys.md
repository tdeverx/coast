# Greys

<!-- options: written by `bun run docs`, from the piece itself -->

Whether what is marked in here is in black and white, apart from what counts for the rest of the screen. The nearest one round a picture decides. It has no box of its own, so it changes nothing about where things stand.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `on` | `boolean` | required | Off, everything in here has its colours. |
| `children` | `Snippet` | required |  |

<!-- /options -->

# Greys

<!-- options -->

## Use

For a part of the screen where pictures of what is not there keep their colours, or lose them, whatever counts for the rest. `grey.on` says it for the whole screen, see [Media](Media.md).

```svelte
<Greys on={settings.greyInSearch}><Search {tiles} /></Greys>
```

- The nearest one round a picture counts, so one can stand in another.
- What is pointed at shows its colours in here as well.
