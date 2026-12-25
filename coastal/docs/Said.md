# Said

<!-- options: written by `bun run docs`, from the piece itself -->

What everyone said about something, over its picture, the way a chat stands over a film. Each is a drop of glass with their face. Yours is still missing: pick your stars in the pill at the foot, and what you say splits off it and goes up to the others.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required | The picture of what it is about. |
| `lines` | `ChatLine[]` | required | What the others said, the first on top. A few: all of them are glass. |
| `you` | `Who` | required |  |
| `value` | `number` | `$bindable(0)` | Your stars, 0 while you have not said. |
| `says` | `(stars: number) => string` | required | What your own drop says for so many stars. |
| `label` | `string` | required | For a screen reader: what is being rated. |

<!-- /options -->

## Use

For after something was watched together. It grew out of the chat in For You: the others' bubbles, and yours beside the stars. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget over name="Afterwards" says={title} note="Monday, with Joss and Devi"><Said {art} {lines} {you} bind:value says={(stars) => `${stars * 2} out of 10`} label="Your rating" /></Widget>
```

- While you have not said, your drop is one with the glass the stars are in. Give your stars and it comes away as a bubble of its own, with what `says` makes of them.
- A few lines only. Each is glass, and a widget is small.
- Its `Widget` is `over`, and it is not pressed as a whole: the stars are.
