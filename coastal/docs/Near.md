# Near

<!-- options: written by `bun run docs`, from the piece itself -->

You in the middle, and everyone as far away as your tastes are apart.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `me` | `Face` | required |  |
| `people` | `(Face & { match: number })[]` | required | How much of your taste each shares, from 0 to 100. |
| `on` | `number` |  |  |

<!-- /options -->


## Use

Who is closest to you. The nearer and bigger, the more you share. It is optional, so it comes from `coastal/charts`.

```svelte
<Near {me} people={friends} on={friend} />
```

- It is a circle, so its `Widget` is `round`.
- For up to seven or so. Press one to put the two of you next to each other with [Meet](Meet.md).
