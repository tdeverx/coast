# Cells

<!-- options: written by `bun run docs`, from the piece itself -->

Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` |  | For a screen reader, when nothing on the page names them. |
| `material` | `'glass' \| 'fill'` | `'glass'` | A fill is for cells that already stand in glass. |
| `children` | `Snippet` | required | Each one a `Cell`. |

<!-- /options -->

## Use

```svelte
<Cells>
  <Cell icon="friends" label="Manage profiles" opens onclick={manage} />
  <Cell icon="logout" label="Log out" onclick={leave} />
</Cells>
```

One piece of glass for lines that belong together, never one each. Lines that do not belong together go in another `Cells`, `gap` apart.

In a [Side](Side.md) that opens, each `Cells` arrives after the one before.

Cells stand `tight` from the glass and from each other. Text and icons start and end 16 from the glass, a button at the end stands as close to the side as to the top.

Several lines to fill in are a form: one `Cells` with a [Field](Field.md) in each. Give it a `label` when nothing on the page names it.
