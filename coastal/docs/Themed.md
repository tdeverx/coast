# Themed

<!-- options: written by `bun run docs`, from the piece itself -->

Whatever is in it is made of other materials than the rest of the page, like a small picture of a theme nobody has picked yet. Everything else about it stays the same. It draws nothing itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `theme` | `Theme` |  | What the three materials are made of in here. Left out, the same as round it. |
| `pictured` | `boolean` | `false` | It stands on a picture with no `Shade` under it. By day what is plain is then as it is at night, or its dark words would be lost on a dark picture. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For something small that shows a theme nobody has picked yet. For the whole app set `theme`, see "Three materials" in the README.

```svelte
<Themed theme={{ ...theme, secondary: finish }}><Button label="Play" /></Themed>
```

Put `pictured` round what stands on a bare picture, as `Card` and `Player` do for theirs:

```svelte
<Themed pictured><Button material="clear" icon="pin" label="Keep it open" bare /></Themed>
```

A menu or a dialog opened from in here stands in a layer of its own, so it is made of what the rest of the app is made of.
