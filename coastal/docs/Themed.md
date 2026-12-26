# Themed

<!-- options: written by `bun run docs`, from the piece itself -->

Whatever is in it is made of other materials than the rest of the page, like a small picture of a theme nobody has picked yet. Everything else about it stays the same. It draws nothing itself.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `theme` | `Theme` | required | What the three materials are made of in here. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For something small that shows a theme nobody has picked yet. For the whole app set `theme`, see "Three materials" in the README.

```svelte
<Themed theme={{ ...theme, secondary: finish }}><Button label="Play" /></Themed>
```

A menu or a dialog opened from in here stands in a layer of its own, so it is made of what the rest of the app is made of.
