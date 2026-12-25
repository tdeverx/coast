# Rings

<!-- options: written by `bun run docs`, from the piece itself -->

A habit as the rings of a tree. Every week adds one: a full week a wide one, a quiet week a thin one. It cannot break or start again, it only grows.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `values` | `number[]` | required | One for each ring, the oldest in the middle. |
| `on` | `number` |  |  |

<!-- /options -->


## Use

A long stretch of time that only grows. A ring is as wide as that week was full, and a week off is a thin gap. It is optional, so it comes from `coastal/charts`.

```svelte
<Rings values={weeks} on={week} />
```

- The oldest is in the middle. Its `Widget` is `round` and `bare`.
