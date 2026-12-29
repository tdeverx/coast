# Swap

<!-- options: written by `bun run docs`, from the piece itself -->

One thing gives way to the next in the same place: the old one goes out of focus while the new one comes into it. It is the only way what stands in glass changes. The glass itself never blurs or fades, it only takes the next shape.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `what` | `T \| undefined` | required | What is handed to `children`. Without it there is nothing. |
| `id` | `string` |  | Which one it is. Another one swaps, the same one only changes. A word or a number is its own, a thing needs one. |
| `by` | `'focus' \| 'fade' \| 'push'` | `'focus'` | Comes into focus, on refocus, and in a surface on push, in unison with the glass. Or fades, on refocus. In glass it is always focus. Fade is for a picture under glass, which cannot see a blur. Push is for a page: the next one slides in over the one before, and an `id` it came past goes back the way it came. |
| `fit` | `boolean \| 'high'` |  | As big as what is in it, and it goes to the next size the way glass splits and joins. The glass round it goes along. In a surface that is a control or a row it does so by itself, and in a panel only its height. `high` does that outside a surface too. |
| `shareWidth` | `boolean` | `false` | With `fit`, let the contents follow the width in motion, as the buttons in the player do. |
| `stands` | `'left' \| 'middle' \| 'right' \| 'beside'` |  | With `fit`: it stands on its foot, at this side, and grows up from there. For glass at the foot of the screen, so what is in it stays where it is meanwhile. Without it, it hangs from its top left. `beside` holds it at the middle of its right side, for what comes out to the left of something: it keeps its place there and never stretches along. One that leaves stays held where it was. |
| `said` | `boolean` | `false` | Someone who does not see it hears what it says each time that changes. For news they did not ask for, like what went wrong. |
| `children` | `Snippet<[what: T, here: boolean]>` | required | Draws it, and hears whether it is still the one that counts. |

<!-- /options -->

## Use

Whenever one thing takes the place of another: an icon, a word, a whole note. The one that leaves keeps what it said until it is out of sight, and someone on the keyboard stays where they are.

```svelte
<Surface material="glass" shape="round" onclick={turn}>
  <Swap what={open ? 'close' : 'menu'}>{#snippet children(name)}<Icon {name} />{/snippet}</Swap>
</Surface>
<Swap id={title.id} what={title}>{#snippet children(title)}<Text>{title.name}</Text>{/snippet}</Swap>
```

In glass this is the only way to change something. The old one goes out of focus and the new one comes into it, on push: the blur, the size and whatever merges or splits all run in unison. The glass never blurs and never fades, it goes to the size of the next one on push, with the same bounce in the direction of travel as glass that splits and joins. What stands in it is held at its corner and stretches a little with the glass on the way. Each part that changes gets its own `Swap`, so what stays the same stays put. The check refuses an `{#if}` with an `{:else}`, a `{#key}`, or one icon or word or another, right in a glass `Surface`.

What stands in glass that connects or pulls away (`connected`, see [Group](Group.md)) goes in and out of focus the same way, by itself.

The width and height in motion belong to the box. Its contents keep their own size. With `fit` and `shareWidth`, a piece can follow along, as the player buttons do in [Chat](Chat.md).

In a surface that is a control or a row, the surface takes the size of what is in it. In a panel it fills the width and only the height glides, unless you set `fit`. Outside a surface it fills the place it is given, and `fit="high"` lets it take its height from what is in it there too.

`fade` is for a picture that lies under glass, like the art in a strip along the edge, since glass cannot see a blur.

With `said` a screen reader reads out what comes, for news nobody pressed for: what went wrong, or that something is needed first. Leave it out for what changes because of a press on it.
