# Fade

<!-- options: written by `bun run docs`, from the piece itself -->

Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen. One inside the other runs out towards two edges.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` | required | Where nothing is left of it. |
| `late` | `boolean` | `false` | All of it is there up to the last stretch, as long as a blur reaches. For what moves out of sight there. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

```svelte
<Fade edge="bottom"><Fade edge="left"><Pictures all={people} shown={id} /></Fade></Fade>
```

It fills what it is in. Use `Shade` instead when the picture may run into the page colour; this is for a picture that ends over something else, like a blur. The glass sees it too.

`late` keeps all of it up to the last stretch, for things that move out of sight there, like the messages of a `Chat`.
