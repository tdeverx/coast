# Segmented

<!-- options: written by `bun run docs`, from the piece itself -->

One of a few, side by side. The mark slides to the one you pick.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `options` | `{ value: string; label: string }[]` | required |  |
| `value` | `string` | required |  |

<!-- /options -->

## Use

```svelte
<Segmented label="Your status" options={statuses} bind:value={status} />
```

Two to four short words. More than that is a list. The mark is a plain tint on push for now. When the clear glass that slides over things is offered by the kit, the mark becomes that, here, and nothing that uses it changes.
