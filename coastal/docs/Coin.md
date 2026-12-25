# Coin

<!-- options: written by `bun run docs`, from the piece itself -->

Something that was earned, with a front and a back. Turns over when it is pressed.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `front` | `string` | required | Both sides as a picture, with nothing round the coin. |
| `back` | `string` | required |  |
| `name` | `string` | required | For a screen reader. |
| `turns` | `boolean` | `false` | It can be turned over. Leave it out in a `Widget` that is pressed as a whole. |

<!-- /options -->


## Use

Something someone earned. With `turns` it is a button that turns it over, and it follows the press. It is optional, so it comes from `coastal/charts`.

```svelte
<Coin turns {front} {back} name="Opening Night" />
```

- Its `Widget` is `bare`, a coin has a shape of its own.
