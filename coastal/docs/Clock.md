# Clock

<!-- options: written by `bun run docs`, from the piece itself -->

A day as a clock with all of its hours, midnight at the top. In the middle stands what the chosen hour is mostly spent on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `hours` | `number[]` | required | One number for each, from midnight on. |
| `on` | `number` |  | The chosen hour. Without one it is the busiest. |
| `art` | `string` |  |  |
| `marks` | `boolean` | `false` | Says where 12, 6, 12 and 6 are, when it is big enough. |

<!-- /options -->


## Use

When something happens most. Midnight is at the top, and the longest line is the busiest hour. It is optional, so it comes from `coastal/charts`.

```svelte
<Clock {hours} on={hour} art={cover} />
```

- It is a circle, so its `Widget` is `round`.
- `marks` puts 12, 6, 12 and 6 in it. Leave them out where it is small.
