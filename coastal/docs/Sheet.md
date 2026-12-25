# Sheet

<!-- options: written by `bun run docs`, from the piece itself -->

A page a day. Pull it off and it falls away, and the next day was under it all along.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `days` | `ChartDay[]` | required | Without gaps, in order. |
| `at` | `number` | required | The day on top, by its `at`. |
| `label` | `string` | required | For a screen reader. |
| `pulls` | `boolean` | `false` | It can be pulled off. Leave it out in a `Widget` that is pressed as a whole. |

<!-- /options -->


## Use

One day, as big as there is room. With `pulls` someone pulls the page off, up for the next day and down for the one before. It is optional, so it comes from `coastal/charts`.

```svelte
<Sheet bind:this={pad} pulls {days} bind:at label="A page for each day" />
```

- `pad.next()` and `pad.before()` do the same for buttons beside it.
- Its `Widget` is `bare`.
