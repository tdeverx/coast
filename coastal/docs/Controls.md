# Controls

<!-- options: written by `bun run docs`, from the piece itself -->

What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is. Grown it is all of it in one low row: play and the steps, the line with its name and times over it, and the buttons. What those open comes out over the pill.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `player` | `Held` | required | What is playing, and what can be done with it. |
| `all` | `boolean` | `false` | All of it, or only how far it is. |
| `at` | `'right' \| 'left' \| 'middle'` | `'right'` | The side the pill stands at. Play is at the other end. |
| `social` | `boolean` | `false` | The chat and the reactions stand at its end, so it leaves room for those. |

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
- Small it is one control high: play, both times, and the chat and the reactions at the end. Grown it is one low row, never wider than two panels: play, the steps, the line with its name and times over it, and the buttons.
- All of the pill's height goes along the line, its name and times too, so nobody has to aim for it.
- The button for the volume grows into a container with the slider when it is pressed. In there it turns the sound off and on. A press anywhere else or Escape makes it a button again.
- Play stands at one end and the chat and the reactions at the other, small and grown. `Chat` draws those three over the room this leaves, so they stay while everything between them changes. With `at="left"` it is the other way round.
- Each of `pages` gets a button. What it opens splits off from the top of the pill and flows back into it when that button is pressed again. Several `Cells` in one stand side by side, a `Section` of `Card`s fits as well.
- On a narrow screen the line stands over the buttons. On a phone there is no room for leaving next to the chat, nor for full screen when two `pages` stand there. The arrow at the top goes back to the page, and the small player has it there.
