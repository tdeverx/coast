# Search

<!-- options: written by `bun run docs`, from the piece itself -->

The search of an app, on the left of the top: the line you type in, made like the one of a `Chat`. At rest it is one button, as high as any and only as wide as what it is for. Pressed, it opens to the line you type in, and a button of glass comes up at its end that clears and closes it. What is found splits off below it. It decides nothing: what is found, and what the keys do, is up to the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required | What it does, for a screen reader. |
| `about` | `string` | required | What is in the list, for a screen reader. |
| `said` | `string` |  | Stands there for a moment in place of the `hint`, like what they just did. |
| `query` | `string` | required |  |
| `hint` | `string` | required | Stands in the empty line, also at rest. |
| `path` | `{ id: string; name: string }[]` | `[]` | What was picked on the way, each a step back. |
| `list` | `T` |  | What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. |
| `view` | `string` | required | Which list that is. Another one swaps, the same one only changes. |
| `active` | `string` |  | The id of the one the keys are on, for a screen reader. The page keeps it in sight. |
| `small` | `boolean` | `false` | At rest only the magnifying glass, for where something else stands beside it and there is little room. |
| `room` | `number` |  | How wide it can be at most, in px. A `Dock` hands it to what stands `beside`. |
| `input` | `HTMLInputElement` | `$bindable()` |  |
| `element` | `HTMLElement` | `$bindable()` | The button it is at rest, to hand the keys back to. |
| `onopen` | `() => void` | required |  |
| `onclose` | `() => void` | required |  |
| `ontype` | `(text: string) => void` | required |  |
| `onback` | `() => void` | required | One step back. |
| `onkeydown` | `(event: KeyboardEvent) => void` | required |  |
| `children` | `Snippet<[list: T, now: boolean]>` | required | Draws the list, and hears whether it is still the one that counts. |

<!-- /options -->

## Use

The search of a whole app, `beside` the way to the pages, in a `Dock` along the top. It is the bar and the field and nothing more: the page says what is found and what the keys do.

```svelte
<Dock at="top" whole={screen.phone && search.open}>
  {#snippet beside(room)}
    <Search open={search.open} {room} label="Search" about="Results" hint="Search" query={search.query} list={search.query ? search.found : undefined} view="found"
      onopen={search.show} onclose={search.hide} ontype={search.type} onback={search.back} onkeydown={search.keydown}>
      {#snippet children(list, now)}<Tiles tiles={list} {now} lit={search.at} empty="Nothing called that" onpick={search.pick} />{/snippet}
    </Search>
  {/snippet}
</Dock>
```

At rest it is as high as a button and only as wide as the `hint` in it. Open it is the line of a [Chat](Chat.md): as high, as round, with its button nested at the end. `said` takes the place of that for a moment, like when they picked something that is done at once.

Open it is as wide as a line can be, or as the `room` its `Dock` hands it. Then it stands higher than a button beside it, with its middle at the same height.

Leave out `list` until there is something to show, and nothing opens below the line. Given one, a panel as wide as the line splits off and flows back in the way everything in a [Group](Group.md) does, as far under it as what splits off from the [Pill](Pill.md). On the way back a long list gets lower too, so it goes up into the line. Give `view` a new name when the list becomes another one, like when someone goes further in. While they type it keeps its name, and only what is new comes into focus.

The ways to the pages are not in it. They stand on the left of the same strip, in a [Fold](Fold.md).

There is no blur and no darkening behind any of it.

On a phone the open line takes the whole width: `whole` on the `Dock` has the rest of the strip step aside.

`small` leaves only a round button with the magnifying glass at rest, for where something else stands beside it on a phone.
