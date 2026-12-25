# Search

<!-- options: written by `bun run docs`, from the piece itself -->

The search in the middle of the top. It is always a pill, made like the one of a `Chat`. At rest it is one button: a magnifying glass, where you are and what that is part of. Pressed, the same glass opens into the line you type in, with a button of glass at its end that clears and closes it. What is found splits off below it. A round button on its left holds the way to every page, and those split off below that. Away from where you started, a way back splits off on the left of both. All of it stands in the middle as one. It decides nothing: what is found, and what the keys do, is up to the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required | What it does, for a screen reader, in front of where you are. |
| `about` | `string` | required | What is in the list, for a screen reader. |
| `name` | `string` | required | Where you are. |
| `line` | `string` | required | What that is part of. |
| `query` | `string` | required |  |
| `hint` | `string` | required | Stands in the empty field. |
| `path` | `{ id: string; name: string }[]` | `[]` | What was picked on the way, each a step back. |
| `list` | `T` |  | What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. |
| `view` | `string` | required | Which list that is. Another one swaps, the same one only changes. |
| `active` | `string` |  | The id of the one the keys are on, for a screen reader. The page keeps it in sight. |
| `links` | `Snippet<[leave: () => void]>` |  | The way to every page, as `Cell`s: a round button on the left opens them below it. Hears how to close them. |
| `linked` | `boolean` | `$bindable(false)` | Whether those are open. |
| `before` | `string` |  | The page you came from. With it a button back to there stands on the left. |
| `small` | `boolean` | `false` | At rest only the magnifying glass, without the button for the pages, for where something else stands beside it and there is little room. |
| `input` | `HTMLInputElement` | `$bindable()` |  |
| `element` | `HTMLElement` | `$bindable()` | The button it is at rest, to hand the keys back to. |
| `onopen` | `() => void` | required |  |
| `onclose` | `() => void` | required |  |
| `ontype` | `(text: string) => void` | required |  |
| `onback` | `() => void` | required | One step back. |
| `onreturn` | `() => void` |  | Back to the page before this one. |
| `onkeydown` | `(event: KeyboardEvent) => void` | required |  |
| `children` | `Snippet<[list: T, now: boolean]>` | required | Draws the list, and hears whether it is still the one that counts. |

<!-- /options -->

## Use

The search of a whole app, in the `middle` of a `Dock` along the top. It is the bar and the field and nothing more: the page says what is found and what the keys do.

```svelte
<Dock at="top" aside={hub.open}>
  {#snippet middle()}
    <Search open={search.open} label="Search" about="Results" name="For You" line="Watch" hint="Search" query={search.query} list={search.query ? search.found : undefined} view="found"
      onopen={search.show} onclose={search.hide} ontype={search.type} onback={search.back} onkeydown={search.keydown}>
      {#snippet links(leave)}<Cells><Cell label="Watch" onclick={() => { go('watch'); leave(); }} />…</Cells>{/snippet}
      {#snippet children(list, now)}<Tiles tiles={list} {now} lit={search.at} empty="Nothing called that" onpick={search.pick} />{/snippet}
    </Search>
  {/snippet}
</Dock>
```

At rest it is one control high. Open it is the line of a [Chat](Chat.md): as high, as round, with its button nested at the end.

Leave out `list` until there is something to show, and nothing opens below the line. Given one, a panel as wide as the line splits off and flows back in the way everything in a [Group](Group.md) does, as far under it as what splits off from the [Pill](Pill.md). On the way back a long list gets lower too, so it goes up into the line. Give `view` a new name when the list becomes another one, like when someone goes further in. While they type it keeps its name, and only what is new comes into focus.

`links` is for the ways to the pages. They stand behind a round button on the left and split off below that button. A press elsewhere, Escape and opening the search close them. Call `leave` once someone picked one.

There is no blur and no darkening behind any of it.

On a phone the open line takes the whole width: the buttons beside it flow into it, and what stands on the right has to step aside.

`small` shows only the magnifying glass at rest, for where something else stands beside it on a phone. The button for the pages is left out there.

Give it `before` once there is a page to go back to. A round button splits off on the left of all of it, and the search makes room; without `before` it flows back in. What `onreturn` does is up to the page, like landing as far down as they had scrolled.
