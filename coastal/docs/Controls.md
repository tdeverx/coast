# Controls

<!-- options: written by `bun run docs`, from the piece itself -->

What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is, with room for play in its middle. Grown it is the line and everything else, and what a button opens takes the place of the line. Play never leaves its place meanwhile.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `player` | `Held` | required | What is playing, and what can be done with it. |
| `all` | `boolean` | `false` | All of it, or only how far it is. |
| `at` | `'right' \| 'left' \| 'middle'` | `'right'` | The side the pill stands at. Play is as far from there small as grown. |
| `count` | `number` | `0` | How many have been said and not seen. |
| `onchat` | `() => void` |  | Someone wants to write. Without it there is nobody to talk to. |

<!-- /options -->

## Use

What stands in the pill of a `Chat` that got a `player`. There is no need to place it yourself: the pill is one, and it swaps between these controls, small and grown, and the chat.

```svelte
<script lang="ts">
  const hands = new Hands(), player = { hands, playing, onplay: play, onstop: stop, onseek: go, pages };
</script>
<FullPlayer {playing} {hands} … />
<Chat {lines} {player} … />
<!-- Which draws, in its pill: -->
<Controls {player} all onchat={write} />
```

- `Hands` goes between the two, since the player stands in the `stage` layer and the pill in the `player` one. The player says when the controls may be there, the pill what someone does with them.
- Small it is one control high: the chat, both times with play between them, and the button for a reaction. Grown it has the line over everything else.
- Play is as far from the side the pill stands at small as grown, so nothing moves away from under a pointer. In the middle it is in the middle.
- Each of `pages` gets a button. What it opens takes the place of the line until that button is pressed again. Several `Cells` in one stand side by side, a `Section` of `Card`s fits as well.
- On a phone there is no room for leaving next to the chat, nor for full screen when two `pages` stand there. The arrow at the top goes back to the page, and the small player has it there.
