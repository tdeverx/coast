# Controls

<!-- options: written by `bun run docs`, from the piece itself -->

What someone can do with what has the whole screen, for the pill of a `Chat`. Small it says how far it is, or during an intro and the like how far that is, with the way past it. Grown it is all of it in one low row: play, the line with its name and times over it, and the buttons. What those open comes out over the pill. The jump back comes out before the line and the jump on after it while someone is at it, and the line for the volume out of its button, over what stands beside it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `player` | `Held` | required | What is playing, and what can be done with it. |
| `all` | `boolean` | `false` | All of it, or only how far it is. |
| `past` | `Skippable` |  | What can be skipped now, from `skippable`. Small, it has the place of the time: its name, a line of its own, what is left of it and the way past it. Grown, the way past it comes out after the jump on, and its name stands beside the title. |
| `at` | `'right' \| 'left' \| 'middle'` | `'right'` | The side the pill stands at. Play is at the other end. |
| `social` | `boolean` | `false` | The chat and the reactions stand at its end, so it leaves room for those. |
| `leaves` | `boolean` | `false` | The button to stop or leave stands at its end too, grown, and needs its room. |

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
- Small it is one control high: play, both times, and the chat and the reactions at the end. With `past`, from `skippable`, it is as wide as a panel and has that in the place of the times: what it is, like Intro, how far it is on a line of its own, what is left of it, and the button past it. `Chat` hands it over and swaps between the two. Grown, that same button comes out after the jump on, and what it goes past stands beside the title. Grown it is one low row, never wider than two panels: play, the line with its name and times over it, and the buttons.
- All of the pill's height goes along the line, its name and times too, so nobody has to aim for it.
- What is seen in the grown row stands `--space-gap` apart, all along it. A button of glass, like play, the way past and leaving, is all of its circle. One without glass is only its sign, so the room its button has round that counts as part of the gap. The buttons `Chat` draws at the end keep to it too. On a narrow screen, where the buttons have a row of their own, what is left of its width goes evenly between them.
- The jump back comes out before the line and the jump on after it while a pointer is at the line, drags it, or is at them. At rest the line has their room. They wait `opens` for a pointer that only passes, and `leaves` for one on its way to them. The keyboard anywhere in the pill brings them too, and where nothing can point, as with a finger, they stay. With `chapters` a skip to the next one comes along after the jump on, looking like it. While something can be skipped the button past that takes its place, on glass, and stays without a pointer. On a phone with the chat only that one is there. The steps between songs always stay. A book steps from one chapter to the next instead, and one without chapters has no steps.
- The button for the volume, pressed, comes out as glass of its own, from its middle to both sides, over it and the buttons beside it, which stay where they are. It stops short of the first button at the end, and the line makes room for it at its other side. In there it turns the sound off and on. While it is out the buttons right under it are out of sight, nothing else in the row takes a press, and a press on its glass beside the line takes hold of the line. It goes back in when the pointer has left it for `leaves`, but not while a hand is still dragging, and by a press anywhere else or Escape.
- Play stands at one end and the chat and the reactions at the other, small and grown. `Chat` draws those three over the room this leaves, so they stay while everything between them changes. With `at="left"` it is the other way round.
- Each of `pages` gets a button. One with an `onclick` does it right away, and `pressed` says that it is on, like the lyrics of a song. One with a `menu` opens that [Menu](Menu.md), for a few choices like the subtitles. What one with `content` opens splits off from the top of the pill and flows back into it when that button is pressed again. Several `Cells` in one stand side by side, a `Section` of `Card`s fits as well.
- On a narrow screen the line stands over the buttons. On a phone there is no room for leaving next to the chat, nor for full screen when the chat and two `pages` stand there. While the way past is there, full screen goes for the chat or two `pages` alone, the jump on goes for the chat, and the jump back for both. The arrow at the top goes back to the page, and the small player has it there.
