# Grows

<!-- options: written by `bun run docs`, from the piece itself -->

A card that comes out of its row and grows into a large one, right where it stands, while those beside it make way. It is still in the page, so it scrolls along with it, and it goes back into the row it came from. What stands in it is a large `Card`. This only takes it from the one size to the other.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `from` | `HTMLElement` | required | The picture it comes out of. |
| `open` | `boolean` | required | While it goes back it is still drawn, until `ongone`. |
| `art` | `string` |  | What that picture shows. It turns into the large one on the way. |
| `through` | `HTMLElement` |  | What was under the pointer when it grew, like a play button. Someone was about to press that, so a press before the pointer has moved still does. |
| `element` | `HTMLElement` | `$bindable()` | All of it on the page, to know whether a pointer is on it. |
| `ongone` | `() => void` |  |  |
| `children` | `Snippet<[there: boolean]>` | required | Draws the large card. Hears whether it is large enough for what is on it. |

<!-- /options -->

## Use

A card someone stays on, that has something to show which needs more room than its row has, like a trailer. What it grows into is the large [Card](Card.md), never a card of its own.

```svelte
<Card name={film.name} art={film.poster} out={!!out} onrest={(picture, on) => { out = { from: picture, through: on }; open = true; }} />
{#if out}
  <Grows from={out.from} through={out.through} {open} art={film.poster} ongone={() => (out = undefined)}>
    {#snippet children(there)}
      <Card size="large" shape="wide" name={film.name} art={film.still} hushed={!there} trailer={{ src: film.trailer, play: there }} onclick={show} />
    {/snippet}
  </Grows>
{/if}
```

- It grows from the middle of its card and keeps to it. Sideways it only moves as far as the screen makes it. Up or down it moves to be seen whole, but its top never goes below the tops of the cards beside it, nor its foot above theirs. In a row that is itself partly off the screen, a part of it stays off too.
- It goes in the content of the page, after the rows, so it scrolls along and lies under everything that lies over the page.
- `hushed` and `play` wait for `there`: words and buttons come once there is room for them, and a trailer never starts in a card that is still growing.
- Close it when the pointer has been off it for `waits.pauses`, and at Escape. `element` is there to know that by.
- Sent back with Escape, it stays there until the pointer has left the card, or it would come right out again.
- Only the cards on its own line make way. They are the children of the nearest `role="group"`, or of what has `data-cards`, as every `Section` has.
- Keep the card in the row, with `out` on it, or the row closes up.
- A finger never rests on a card. It has the menu with a long press.
