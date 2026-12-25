# Parts

<!-- options: written by `bun run docs`, from the piece itself -->

All of something as one bar, cut into its parts. Each is as long as its share, and made of a picture of what it mostly was.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `parts` | `Part[]` | required | In their order. One without a value takes no room. |
| `on` | `number` |  | The chosen part. The others step back. |

<!-- /options -->

## Use

What a stretch of time was made of, when the parts are few: watching, playing, listening and reading. One bar, so the eye compares lengths and nothing else. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget name="What it was" says="Mostly watching" note="9h 29m of 15h 51m" {at} to={3} onat={(to) => (at = to)}><Parts {parts} on={at} /></Widget>
```

- Each part is a picture of what it mostly was, and says its name where that has room. A part without a value is left out.
- For more than a handful of parts, or for parts over time, use [Bars](Bars.md).
