# Fade

<!-- options: written by `bun run docs`, from the piece itself -->

Lets what is in it run out towards one edge, on the same curve as the blur. For a picture that ends in the middle of the screen. One inside the other runs out towards two edges. With `blurs` it goes out of focus on the way, and what is behind it stays sharp.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `edge` | `'top' \| 'right' \| 'bottom' \| 'left' \| 'top left' \| 'top right' \| 'bottom left' \| 'bottom right'` | required | Where nothing is left of it. Towards a corner it runs out along the whole diagonal, and then it is neither `late` nor does it blur. |
| `late` | `boolean` | `false` | All of it is there up to the last stretch, as long as a blur reaches. For what moves out of sight there. |
| `blurs` | `boolean` | `false` | The progressive blur, on what is in it and never on what is behind it. It costs something with every picture something in it changes, so only while something stands there. |
| `stands` | `number` |  | For `late`: how long that stretch is, in px, when it is not as long as a blur reaches. |
| `past` | `boolean` | `false` | For `late`: what it is in goes on past the screen, like a `Plane` that is `past`. The stretch ends at the edge of the screen. |
| `much` | `number` | `1` | How much is taken away, while it comes and goes. At 0 it does nothing. |
| `lets` | `boolean` | `false` | Lets a little of what is behind it through even where it is strongest, as much as text at rest does. Not for `late`. |
| `flows` | `boolean` | `false` | As high as what is in it, where it would fill what it stands in. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

```svelte
<Fade edge="bottom"><Fade edge="left"><img src={art} alt="" /></Fade></Fade>
```

It fills what it is in. Use `Shade` instead when the picture may run into the page colour; this is for a picture that ends over something else, like a blur. The glass sees it too.

Towards a corner, like `edge="bottom left"`, it runs out along the diagonal. `lets` keeps it a little see-through even where it is strongest, for a picture that lies over something you should still sense.

`late` keeps all of it up to the last stretch, for things that move out of sight there, like the messages of a `Chat`. `stands` makes that stretch as long as what stands over it, `past` ends it at the edge of the screen in a `Plane` that goes on past it, and `much` brings it in and out. With `flows` it is as high as what is in it, like a panel that scrolls.

What scrolls away in a `Side` and a `Rail`, and what is said in a `Chat`, uses this for now, in place of the progressive blur. `blurs.away` from the kit is the one switch for all three, off for now: on brings the strips of `Edge` back, where there is a progressive blur at all (`blurs.none` off and `blurs.progressive` on, see `Surface`).

`blurs` puts the progressive blur on what is in it, glass included, on the same curve and as strong as the blur a `Surface` has. What is behind it is never touched, and nothing of it has to be read, so it fits where content leaves over something else that stays sharp. Use `Surface material="blur"` when what is behind has to blur too. Switch it on only while something stands in the stretch: the browser makes the blur again whenever something in it changes.

With a plain material that blurs (see the README, "Three materials"), a `late` one has no mask of its own: that would keep every plain body in it from blurring what is behind it. Each part in it runs out by itself then, on the same curve and in the same place, and only the parts that stand in the stretch are touched. `blurs` does nothing there, so it only fades. With glass, or with a plain material without a blur, it is one mask as before.

Only the progressive blur measures the box for its SVG filter. The ordinary mask follows the stretch in CSS, and a plain material that blurs measures its own parts.
