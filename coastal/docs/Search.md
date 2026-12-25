# Search

<!-- options: written by `bun run docs`, from the piece itself -->

The search along the top. It is always a pill. At rest it is one button: a magnifying glass, where you are and what that is part of. Pressed, the same pill gets wider where it stands and is the field you type in, and everything you can reach splits off below it, as glass of its own. Closed, that flows back in. The magnifying glass never moves. Away from where you started, a way back splits off to its left, and it makes room for that. It decides nothing: what is found, and what the keys do, is up to the page.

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
| `list` | `T` | required | What it opens to. Handed on to what draws it, also while it leaves. |
| `view` | `string` | required | Which list that is. Another one swaps, the same one only changes. |
| `active` | `string` |  | The id of the one the keys are on, for a screen reader. The page keeps it in sight. |
| `before` | `string` |  | The page you came from. With it a button back to there stands on the left. |
| `small` | `boolean` | `false` | At rest only the magnifying glass, for where something else stands beside it and there is little room. |
| `input` | `HTMLInputElement` | `$bindable()` |  |
| `element` | `HTMLElement` | `$bindable()` | The glass, to hand the keys back to. |
| `onopen` | `() => void` | required |  |
| `onclose` | `() => void` | required |  |
| `ontype` | `(text: string) => void` | required |  |
| `onback` | `() => void` | required | One step back. |
| `onreturn` | `() => void` |  | Back to the page before this one. |
| `onkeydown` | `(event: KeyboardEvent) => void` | required |  |
| `children` | `Snippet<[list: T, now: boolean]>` | required | Draws the list, and hears whether it is still the one that counts. |

<!-- /options -->

## Use

The search of a whole app, at the start of a `Dock` along the top. It is the bar and the field and nothing more: the page says what is found and what the keys do.

```svelte
<Dock at="top">
  {#snippet start()}
    <Search open={search.open} label="Search" about="Results" name="For You" line="Watch" hint="Search" query={search.query} list={search.found} view="found"
      onopen={search.show} onclose={search.hide} ontype={search.type} onback={search.back} onkeydown={search.keydown}>
      {#snippet children(list, now)}<Tiles tiles={list} {now} lit={search.at} empty="Nothing called that" onpick={search.pick} />{/snippet}
    </Search>
  {/snippet}
</Dock>
```

Give `view` a new name when the list becomes another one, like when someone goes further in. While they type it keeps its name, and only what is new comes into focus.

It is a pill at rest and open, always one control high. What it opens to is a panel of its own below, as wide as the field: it splits off and flows back in the way everything in a [Group](Group.md) does, and stands as far under the pill as what splits off from the [Pill](Pill.md). On the way back a long list gets lower too, so it goes up into the field.

There is no blur and no darkening behind either.

On a phone it takes the whole width, so let what stands on the right step aside while it is open.

`small` shows only the magnifying glass at rest, for where something else stands beside it on a phone.

Give it `before` once there is a page to go back to. A round button splits off to its left and the search makes room; without `before` it flows back in. What `onreturn` does is up to the page, like landing as far down as they had scrolled. On a phone the button also steps in while the search is open.
