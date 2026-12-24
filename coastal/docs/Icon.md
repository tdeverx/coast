# Icon

<!-- options: written by `bun run docs`, from the piece itself -->

One size, one stroke: a little heavier than the text beside it. The pictures are Hugeicons, the library Coast uses.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `IconName` | required |  |
| `size` | `'small' \| 'normal' \| 'large'` | `'normal'` | Small beside small text, large in a large button. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | How it went. Only for news of that, and next to words that say it too. |
| `on` | `boolean` | `false` | Filled in, where the picture is one closed shape, like a heart or what someone says. The others stay as they are. |
| `turned` | `boolean` |  | Turns a quarter round and back, like the arrow of something that opens in place. |

<!-- /options -->

## Use

Next to text, or alone in a circle with a `label` on the surface.

```svelte
<Icon name="search" />
```

An icon is always a little heavier than the text beside it, never lighter and never set by hand. The check compares its line with the stems of `--text-body` and fails outside 10 to 25% heavier, so when the text's weight, its size or `--size-icon` moves, the stroke moves along.

It has as much ink as the text beside it, in every state. See the levels in [Text](Text.md).

Every icon comes from [Hugeicons](https://hugeicons.com) (MIT, the free set), the same library and the same names as Coast's own `Icon`. Never draw one. If a picture is missing, add its import and one name here, named after what it shows and not after where it is used. Play, pause and stop are solid, the rest are lines.

`tone` colours it by how something went: `success`, `warning` or `danger`. Anything else keeps the colour of the text beside it.

The logo of a service, like Jellyfin or Steam, belongs to the app and not to the kit.
