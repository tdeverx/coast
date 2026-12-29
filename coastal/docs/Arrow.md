# Arrow

<!-- options: written by `bun run docs`, from the piece itself -->

One of the two arrows that go through what is side by side: a row, a few titles that take turns, a line of choices. Always without glass, so they are the same everywhere.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `way` | `'back' \| 'on'` | required | Back to what came before, or on to what comes next. |
| `label` | `string` | required | Only a screen reader says it, and a pointer that rests on it. |
| `disabled` | `boolean` |  | There is nothing more that way. |
| `onclick` | `() => void` | required |  |

<!-- /options -->

## Use

The only arrows for going back and on through things side by side. A [Section](Section.md) puts them at the end of the title of every row, a [Hero](Hero.md) round its other controls, and a [Segmented](Segmented.md) with `arrows` at its ends. None of them draws one of its own, so a change here is a change everywhere.

```svelte
<Arrow way="back" label="Previous" onclick={() => step(-1)} />
<Arrow way="on" label="Next" disabled={!more} onclick={() => step(1)} />
```

It never has glass, and answers like any [Button](Button.md) without it. With nothing more that way it is `disabled` and stays where it is, so the other one never moves.

The way back out of a page is not one of these: that is a [Button](Button.md) with `left`.
