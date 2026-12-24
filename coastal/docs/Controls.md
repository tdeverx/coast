# Controls

<!-- options: written by `bun run docs`, from the piece itself -->

The controls of what has the whole screen, in one piece of glass. At rest it is a small pill: play, and how far it is. Pointed at or tapped, the same glass grows into the line and everything else, and what a button opens stands in it too. Play never leaves its place.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `playing` | `Playing` | required | What is playing. |
| `line` | `string` |  | Under its title: the chapter, or who has the controls. |
| `host` | `string` |  | Who has the controls, when that is someone else. |
| `shown` | `boolean` | required | Out of sight it is small again, for the next time. |
| `keys` | `boolean` | `false` | The keyboard is in it, so all of it is there. |
| `pages` | `Part[]` | `[]` | What opens in it, each with a button of its own. |
| `page` | `string` | `$bindable()` | The id of the one that is open. |
| `volume` | `number` | `$bindable()` | From 0 to 100. Without it there is no volume. |
| `muted` | `boolean` | `$bindable(false)` |  |
| `full` | `boolean` |  | Whether the player has the whole display. Left out, there is no button for it. |
| `moving` | `number` | `$bindable()` | Where the line is dragged to, and what is pointed at on it, in seconds. |
| `pointing` | `number` | `$bindable()` |  |
| `grown` | `boolean` | `$bindable(false)` | All of it is there. |
| `broad` | `number` | `$bindable(0)` | How wide it gets, in px, to know what has room beside it. |
| `onplay` | `() => void` | required |  |
| `ongo` | `(by: number) => void` | required | On or back by so many seconds. |
| `onseek` | `(seconds: number) => void` | required |  |
| `onback` | `() => void` |  |  |
| `onskip` | `() => void` |  |  |
| `onstop` | `() => void` | required |  |
| `onfull` | `() => void` |  |  |

<!-- /options -->

## Use

A `FullPlayer` with `pages` draws it, at its foot. By itself it is for something that plays without having the screen.

```svelte
<Controls {playing} shown={there} pages={[{ id: 'words', icon: 'subtitles', label: 'Subtitles', content: subtitles }]} onplay={play} ongo={by} onseek={go} onstop={stop} />
```

- At rest it is one control high, with play and both times. A pointer on it, a tap or the keyboard makes it grow, and away from it it is small again. For a song it stays as large as it gets.
- Play stands in the middle and stays there while the glass grows, so nothing moves away from under a pointer.
- Each of `pages` gets a button. What it opens takes the place of the line, in the same glass, until the button is pressed again. Several `Cells` in one stand side by side, a `Section` of `Card`s fits as well.
- `broad` says how wide it gets, to know whether something fits beside it.
