# Mosaic

<!-- options: written by `bun run docs`, from the piece itself -->

A picture in pieces, one for each thing there is to get. What someone has shows its piece, what is still to get is dark, so the picture is whole once they have all of it. Pointed at, a piece says what it is for.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string` | required | A wide picture. |
| `pieces` | `Piece[]` | required | In the order they lie, from the top left. A few more or less than fill the last line is no trouble: the last ones are wider. |
| `at` | `number` | `$bindable()` | Which one is pointed at or was pressed, counted from 0. |
| `onpick` | `(piece: number) => void` |  |  |

<!-- /options -->

## Use

What there is to get in a game, as one picture that fills in. Pointing at a piece names it, and so does the keyboard. Say more about that one under it, from `at`: with very many, a piece is too small for words. Each is a [MosaicPiece](MosaicPiece.md).

```svelte
<Mosaic {art} pieces={[{ name: 'Early riser', line: '41% of players have it', done: true }, { name: 'Every key' }]} bind:at />
```
