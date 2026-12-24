# Cells

<!-- options: written by `bun run docs`, from the piece itself -->

Lines that belong together, on one piece of glass. Every `Cell` in it is as round as the glass allows.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` |  | For a screen reader, when nothing on the page names them. |
| `title` | `string` |  | Names them over the glass, where everyone reads it. |
| `message` | `string` |  | A few words about all of them, under the glass. |
| `state` | `'wrong'` |  | `wrong` puts a sign in front of the message, and a screen reader says it at once. |
| `material` | `'glass' \| 'fill'` | `'glass'` | A fill is for cells that already stand in glass. |
| `disabled` | `boolean` | `false` | None of them can be used now, like while a form is sent. |
| `children` | `Snippet` | required | Each one a `Cell`. Some that only stand there now and then go in a `Swap`, and the glass grows and shrinks for them. |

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

Several lines to fill in are a form: one `Cells` with a [Field](Field.md) in each. `title` names it over the glass, `message` says a few words under it, and `state="wrong"` makes that what went wrong with all of it. `disabled` holds every line while the form is sent. Give it a `label` when nothing on the page names it. The whole form is a [Stack](Stack.md) with `onsend`.

A line that is only there now and then goes in a [Swap](Swap.md), so it comes into focus and the glass grows for it. It brings its own gap along. The `message` does the same by itself.

```svelte
<Swap id={fresh ? 'code' : undefined} what={fresh || undefined}>{#snippet children()}<Cell icon="ticket" label="Invite code">…</Cell>{/snippet}</Swap>
```
