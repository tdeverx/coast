# Fade

<!-- options: written by `bun run docs`, from the piece itself -->

Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen. One inside the other runs out towards two edges. With `blurs` it goes out of focus on the way, and what is behind it stays sharp.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left'` | required | Where nothing is left of it. |
| `late` | `boolean \| 'long'` | `false` | All of it is there up to the last stretch, as long as a blur reaches, or `long`: one control more. For what moves out of sight there. |
| `blurs` | `boolean` | `false` | The progressive blur, on what is in it and never on what is behind it. It costs something with every picture something in it changes, so only while something stands there. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

```svelte
<Fade edge="bottom"><Fade edge="left"><Pictures all={people} shown={id} /></Fade></Fade>
```

It fills what it is in. Use `Shade` instead when the picture may run into the page colour; this is for a picture that ends over something else, like a blur. The glass sees it too.

`late` keeps all of it up to the last stretch, for things that move out of sight there, like the messages of a `Chat`.

`blurs` puts the progressive blur on what is in it, glass included, on the same curve and as strong as the blur a `Surface` has. What is behind it is never touched, and nothing of it has to be read, so it fits where content leaves over something else that stays sharp. Use `Surface material="blur"` when what is behind has to blur too. Switch it on only while something stands in the stretch: the browser makes the blur again whenever something in it changes.
