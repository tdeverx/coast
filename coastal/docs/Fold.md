# Fold

<!-- options: written by `bun run docs`, from the piece itself -->

A round button of glass that turns into what it holds. With `says` it is a pill that says where you are. Pressed, the same glass grows from where it stands, over what is beside and below it, and back into the button on the way out. Away from where you started, a way back splits off on its left. Something beside it that opens can take it in, like a `Search`: it flows into that glass and its place goes along. A press anywhere else, Escape and going on somewhere else close it. A step in, Escape goes a step back first, like in a `Menu`.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `icon` | `IconName` | required |  |
| `label` | `string` | required | What it holds, for a screen reader and as its hint. |
| `says` | `string` |  | Stands beside the icon at rest, like where you are. Without it the button is round. |
| `logo` | `string` |  | The same as a picture, see-through round it, like the logo of a franchise. It takes the place of the icon and the words, which are still what a screen reader says. |
| `pressed` | `boolean` |  | What it holds is not as it was at first, like something being left out. It looks like any button that is on. |
| `open` | `boolean` | `$bindable(false)` |  |
| `before` | `string` |  | The page you came from. With it a button back to there stands on the left. |
| `onreturn` | `() => void` |  | Back to the page before this one. |
| `onback` | `() => void` |  | What it holds is a step in: a step back, for Escape and the left arrow. Without it Escape closes it. |
| `taken` | `boolean` | `false` | What stands beside it has opened and takes it in. On a phone the way back goes along, else that stays. |
| `into` | `HTMLElement` |  | The glass that takes it in, in the same `Group`. |
| `children` | `Snippet<[leave: () => void]>` | required | What it holds, like a `Stack` of `Cell`s. Hears how to close it. |

<!-- /options -->

## Use

The ways to every page, on the left of the strip along the top. Alone it goes in the `start` of a [Dock](Dock.md), beside a search in the `start` of that.

```svelte
<Dock at="top">
  {#snippet start()}
    <Fold icon="menu" label="Pages">
      {#snippet children(leave)}<Stack gap="tight"><Cell icon="film" label="Watch" onclick={() => { leave(); go('watch'); }} />…</Stack>{/snippet}
    </Fold>
  {/snippet}
</Dock>
```

The button itself becomes what it holds: one piece of glass that grows from its place at the top left, and shrinks back into the button. Its place on the strip stays as large as the button, so nothing beside it moves. It grows over that. In the `start` of a [Search](Search.md) the two are one group, so it takes the search in while it is open, and an open search takes it in (`taken`, `into`). Call `leave` once someone picked something.

The arrows, Home and End walk over it like over a [Menu](Menu.md). When what it holds has gone a step in, give it `onback`: then Escape and the left arrow go a step back, and the next Escape closes it. It should open on the first step again.

Give it `says` to have it say where you are, with the `icon` of that place: a pill then, as wide as the word. It opens and closes the same way, and its place on the strip is as wide as the pill. Keep it to the few places it holds, not the title of a page, so it stays short.

What it holds can be longer than the screen: then it scrolls inside, and the glass ends where the screen does.

It is for a few lasting places, and for how the page is looked at, like its order and what of it shows: that is a second one beside it, only an icon, `pressed` while something is left out. What you can do with one thing goes in a [Menu](Menu.md).

```svelte
<Stack across>
  <Fold icon="menu" label="Pages" says="Movies">…</Fold>
  <Fold icon="sliders" label="Sort and filter" onback={one && back}>…</Fold>
</Stack>
```

Give it `before` once there is a page to go back to. A round button splits off on its left, at the edge, and it makes room; without `before` that flows back in. What `onreturn` does is up to the page, like landing as far down as they had scrolled.
