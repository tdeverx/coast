# Icon

<!-- options: written by `bun run docs`, from the piece itself -->

One size, one stroke: a little heavier than the text beside it. The pictures are Hugeicons, the library Coast uses.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `IconName` | required |  |
| `size` | `'small' \| 'normal' \| 'large'` | `'normal'` | Small beside small text, large in a large button. |
| `tone` | `'success' \| 'warning' \| 'info' \| 'danger'` |  | How it went. Only for news of that, and next to words that say it too. |
| `on` | `boolean` | `false` | Filled in, where the picture is one closed shape, like a heart, a moon or what someone says. The others stay as they are. |
| `turned` | `boolean \| number` |  | Turns a quarter round and back, like the arrow of something that opens in place. Or as many degrees as said. |

<!-- /options -->

## Use

Next to text, or alone in a circle with a `label` on the surface.

Use `thumbsUp` for Taste and Like, `thumbsDown` for Dislike, `heart` for Love and `closeCircle` for Hate. Use `eyeOff` for Not interested and `pin` for Pin.

```svelte
<Icon name="search" />
```

An icon is always a little heavier than the text beside it, never lighter and never set by hand. The check compares its line with the stems of `--text-body` and fails outside 10 to 25% heavier, so when the text's weight, its size or `--size-icon` moves, the stroke moves along.

It has as much ink as the text beside it, in every state. See the levels in [Text](Text.md).

Every icon comes from [Hugeicons](https://hugeicons.com) (MIT, the free set), the same library and the same names as Coast's own `Icon`. Never draw one. If a picture is missing, add its import and one name here, named after what it shows and not after where it is used. Play, pause and stop are solid, the rest are lines.

An icon the library draws much smaller than the others, like `sparkle`, is drawn larger here, with a line as thick as any (`larger` in the piece).

Alone in a circle it stands where it looks centred, not where its edges are: a play triangle a little to the right, a head on shoulders a little higher. Each icon has its own distance, in `elements/centre.ts`, never more than one px in a normal icon. `Icon` takes it by itself in every `Surface` that is a circle, so in every `Button bare` too. A badge, or a small button with words, has a round end, and its icon stands in the middle of that the same way (`leads` on [Surface](Surface.md)). Never move an icon by hand. Beside text anywhere else it stays where it is, so its edges line up with the others.

The check works out every distance from the picture itself. A new icon that needs one, or a picture that changed, fails until its line in `elements/centre.ts` is right, and the check says what to write.

`tone` colours it by how something went: `success`, `warning` or `danger`. Anything else keeps the colour of the text beside it.

The logo of a service, like Jellyfin or Steam, belongs to the app and not to the kit.
