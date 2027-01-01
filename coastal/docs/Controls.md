# Controls

<!-- options: written by `bun run docs`, from the piece itself -->

The one bar for whatever goes along something, for the pill of a `Chat`: a film, a song or a book that has the whole screen, and a movie, a show, a collection or a world while someone is on its page. On a page it is always all there. Over a film small it says how far it is, or during an intro and the like how far that is, with the way past it. Grown it is all of it in one low row: play, the line with its name and times over it, and the buttons. What those open comes out over the pill. The jump back comes out before the line and the jump on after it while someone is at it, and the line for the volume out of its button, over what stands beside it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `player` | `Held` | required | What is playing, or what the page goes along, and what can be done with it. |
| `all` | `boolean` | `false` | All of it, or only how far it is. |
| `past` | `Skippable` |  | What can be skipped now, from `skippable`. Small, it has the place of the time: its name, a line of its own, what is left of it and the way past it. Grown, the way past it comes out after the jump on, and its name stands beside the title. |
| `at` | `'right' \| 'left' \| 'middle'` | `'right'` | The side the pill stands at, which it grows from. What is in it stands in the same order everywhere: play first, the buttons last. |
| `social` | `boolean` | `false` | The chat and the reactions stand at its end, so it leaves room for those. |
| `leaves` | `boolean` | `false` | The button to stop or leave stands at its end too, grown, and needs its room. |

<!-- /options -->

## Use

What stands in the pill of a `Chat` that got a `player`. There is no need to place it yourself: the pill is one, and it swaps between these controls, small and grown, and the chat.

It is the only bar there is. What it goes along is in `playing`:

| For | `kind` | It counts in | Its `chapters` |
| --- | --- | --- | --- |
| A film, an episode | `film` | seconds | chapters |
| A song | `song` | seconds | none |
| A book that is read out, with `one: 'chapter'` | `song` | seconds | chapters |
| A book that is open | `book` | pages | chapters |
| The page of a movie | `page` | seconds | scenes |
| The page of a show | `page` | episodes | seasons |
| The page of a collection | `page` | titles | titles |
| A world | `page` | hours | phases or eras |
| The page of a book, or of a series of books or comics | `page` | pages or issues | chapters, books or volumes |

A new kind of media picks a row or gets one. It never gets a bar of its own.

### On a page

```svelte
<Chat lines={[]} alone at="middle" {…} player={{
  hands, play: 'Resume', onplay, onstop, onseek: (to) => stops.go(to), onlook: (to) => stops.go(to), onback, onskip,
  playing: { kind: 'page', one: 'title', id: 'marvel', title: 'Marvel', at: 26, length: 176, look, chapters, what },
  pages: [{ id: 'back', icon: 'history', label: 'Back to where you are', disabled: look === undefined, onclick: stops.back }, { id: 'orders', icon: 'sliders', label: 'Order', menu: orders }],
}} />
```

- `at` is where someone is, and only changes when they get further. `look` is what is on the screen. All of the ink goes up to the nearer of the two and less of it on to the other, so both can be seen. When the page opens at `at`, it looks as over a film.
- With [Stops](Stops.md), give the one someone is at only a `from`, the same as `at`, so it is one place on the line. Next to a row, `look` is what is in view, and `onlook` brings another there. It hears every step of a drag, and nothing once that is let go.
- `what` says what is at a place: over the line, and in what comes out for a pointer or a finger. Without `art` that is only its name and where it is.
- `play` is what the button says that plays or reads on. Without it there is none, and `off` is for something that is not there to play. Where someone may not play there is no button, and where it only isn't there it is `off`. It says Resume in the middle of something, else Play. `onback` and `onskip` go to the one before and the one after, and `one` is what those are, so they say Previous episode and Next episode.
- What is left is said the way it is over what plays: a time with a minus, and what is counted as `toGo`, like 8 to go.
- Every page has the way back to where someone is as the first of its `pages`, off while they are there.
- What its `pages` do can be a `menu`, `content` that comes out over the bar, or an `onclick`.

### Over what plays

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
- Small, a button of glass stands `--space-tight` from the edge all round, and words `--space-gap` from the button and from the end.
- With `ends` on what plays, when it is over stands after what is left of it, quiet, and goes first when there is no room for it: the name is never cut off for it.
- With `live` on what plays it is on like television: from when to when, in the place of the time and what is left. There is no line and there are no jumps then, only play and pause. Its `line` is the place to say what comes next.
- A page with a `menu` can be `pressed`, for something that is set, like a sleep timer. Its picture fills in.
- All of the pill's height goes along the line, its name and times too, so nobody has to aim for it.
- What is seen in the grown row stands `--space-gap` apart, all along it. A button of glass, like play, the way past and leaving, is all of its circle. One without glass is only its sign, so the room its button has round that counts as part of the gap. The buttons `Chat` draws at the end keep to it too. On a narrow screen, where the buttons have a row of their own, it is the same distance: play and the steps stand at the one end and the rest at the other, with what is left of the width between those two. A sign that stands at an end is as far in as the name and the line over it. Only a row with more in it than fits stands closer, all of it alike.
- The jump back comes out before the line and the jump on after it while a pointer is at the line, drags it, or is at them. At rest the line has their room. They wait `opens` for a pointer that only passes, and `leaves` for one on its way to them. The keyboard anywhere in the pill brings them too, and where nothing can point, as with a finger, they stay. With `chapters` a skip to the next one comes along after the jump on, looking like it. While something can be skipped the button past that takes its place, on glass, and stays without a pointer. On a phone with the chat only that one is there. The steps between songs always stay. A book steps from one chapter to the next instead, with the same two signs, and one without chapters has no steps. A page steps from one thing to the next in that way too.
- The button for the volume, pressed, comes out as glass of its own, from its middle to both sides, over it and the buttons beside it, which stay where they are. It stops short of the first button at the end, and the line makes room for it at its other side. In there it turns the sound off and on. While it is out the buttons right under it are out of sight, nothing else in the row takes a press, and a press on its glass beside the line takes hold of the line. It goes back in when the pointer has left it for `leaves`, but not while a hand is still dragging, and by a press anywhere else or Escape.
- Play stands at one end and the chat and the reactions at the other, small and grown. `Chat` draws those three over the room this leaves, so they stay while everything between them changes. That order is the same in every corner: `at` only says which side it grows from.
- Each of `pages` gets a button. One with a `menu` opens that [Menu](Menu.md), for a few choices like the subtitles. One with a `row` makes way for it: the pill itself becomes that, like a [Lane](Lane.md), until its way back. What one with `content` opens splits off from the top of the pill and flows back into it when that button is pressed again. That is for a `Section` of `Card`s, never for boxes in the glass.
- On a narrow screen the line stands over the buttons. A page on a phone on its side has them beside each other, because that screen is low. A page with nothing to press there only has the line, with as much room round it at both ends. On a phone there is no room for leaving next to the chat, nor for full screen when the chat and two `pages` stand there. While the way past is there, full screen goes for the chat or two `pages` alone, the jump on goes for the chat, and the jump back for both. The arrow at the top goes back to the page, and the small player has it there.
