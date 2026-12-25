# Dot

<!-- options: written by `bun run docs`, from the piece itself -->

A small sign of how something is, beside the word that says it. The word does the telling, the colour only helps.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `tone` | `'success' \| 'warning' \| 'danger' \| 'info'` |  | Well or there, wants a look or away, wrong or busy, good to know or open to company. Without one it is only an outline. |
| `full` | `boolean` | `false` | Filled in, in the colour of the words, for what is new. |

<!-- /options -->

## Use

Always next to the word it goes with, since a colour alone is not seen by everyone. `Switcher` puts it before the status.

```svelte
<Dot tone="success" /><Text role="small" quiet>Online</Text>
```
