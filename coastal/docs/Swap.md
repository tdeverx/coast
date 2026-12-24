# Swap

<!-- options: written by `bun run docs`, from the piece itself -->

One thing gives way to the next in the same place. Halfway, both are there.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `id` | `string \| undefined` | required | Which one it is. Another one swaps, the same one only changes. Without one there is nothing. |
| `what` | `T \| undefined` | required | What is handed to `children`. |
| `by` | `'focus' \| 'fade'` | `'focus'` | Comes into focus, on refocus, or fades, on `--motion`. Focus is only for what no glass stands over. |
| `fit` | `boolean` | `false` | As big as what is in it, and it glides from one size to the next. The glass round it goes along. |
| `children` | `Snippet<[what: T, here: boolean]>` | required | Draws it, and hears whether it is still the one that counts. |

<!-- /options -->

## Use

When one thing takes the place of another. The one that leaves keeps what it said until it is out of sight, and someone on the keyboard stays where they are.

```svelte
<Swap id={title.id} what={title}>{#snippet children(title)}<Text>{title.name}</Text>{/snippet}</Swap>
```

`focus` blurs with CSS, which the glass cannot see, so under glass use `fade`.

With `fit` it is as big as what is in it, and the glass round it glides along to the next size.
