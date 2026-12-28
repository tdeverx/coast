# Search

<!-- options: written by `bun run docs`, from the piece itself -->

The search of an app, on the left of the top: the line you type in, made like the one of a `Chat`. At rest it is one button, as high as any and only as wide as what it is for. Pressed, it opens to the line you type in, and a button of glass comes up at its end that clears and closes it. What is found splits off below it. Away from where you started, a way back splits off on its left, like that of a `Fold`. Open, this takes that in too. What stands `aside` is about the page, like a `Segmented` with the ways to see it. Open, this takes all of that in and has its place. What stands before it, like a `Fold`, is one group with it: open it takes that in, and that can open over it. It decides nothing: what is found, and what the keys do, is up to the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `open` | `boolean` | required |  |
| `label` | `string` | required | What it does, for a screen reader. |
| `about` | `string` | required | What is in the list, for a screen reader. |
| `said` | `string` |  | Stands there in place of the `hint`: what they just did, or where they are. |
| `query` | `string` | required |  |
| `hint` | `string` | required | Stands in the empty line, also at rest. |
| `icon` | `IconName` |  | Stands before what is `said`, and alone when it is `small`. Without it that is the magnifying glass, and what is `said` has none. |
| `path` | `{ id: string; name: string }[]` | `[]` | What was picked on the way, each a step back. A phone only has room for the last one. |
| `list` | `T` |  | What it found, below it. Handed on to what draws it, also while it leaves. Without it there is only the line to type in. |
| `view` | `string` | required | Which list that is. Another one swaps, the same one only changes. |
| `active` | `string` |  | The id of the one the keys are on, for a screen reader. The page keeps it in sight. |
| `small` | `boolean \| 'beside'` | `false` | At rest only its icon, for where something else stands beside it and there is little room. `true` takes in what stands before it, `'beside'` leaves that where it is. |
| `room` | `number` |  | How wide it can be at most, in px. A `Dock` hands it to what stands `beside`. |
| `foot` | `boolean` | `false` | It stands in something with a foot, like a `Side`. It is as wide as that has room for, and what is found ends over the foot. |
| `before` | `string` |  | The page you came from. With it a button back to there stands on the left. Open, this takes it in: that has its own way out. |
| `away` | `'left' \| 'down' \| 'right'` | `'left'` | Which way the page goes when someone goes back, as `Pages` moves it. The arrow points there. With less movement it goes nowhere, and the arrow points left. |
| `onreturn` | `() => void` |  | Back to the page before this one. |
| `aside` | `Snippet<[taken: boolean, glass: HTMLElement \| undefined]>` |  | What the page itself has, between the way back and this, like a `Segmented` and a `Button`. Its place goes while this is open. Hears whether it is taken in, and the glass that does, for their `connected` and `from`. |
| `tools` | `Snippet` |  | Bare `Button`s for the page behind it, before the one that closes it, and only there while this is open. A menu of theirs leaves this open. |
| `start` | `Snippet<[taken: boolean, glass: HTMLElement \| undefined]>` |  | What stands before it, on its left. Hears whether this takes it in, open or small, and the glass that does. |
| `over` | `boolean` | `false` | That has opened over this, like a `Fold`. Then this flows into it, and comes back out to its place after. |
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

At rest it is as high as a button and only as wide as the `hint` in it. Open it is the line of a [Chat](Chat.md): as high, as round, with its button nested at the end. `said` takes the place of that for a moment, like when they picked something that is done at once, or for good, as where someone is. With an `icon` that still looks like something to search with.

Open it is as wide as a line can be, or as the `room` its `Dock` hands it. Then it stands higher than a button beside it, with its middle at the same height.

Leave out `list` until there is something to show, and nothing opens below the line. Given one, a panel as wide as the line splits off and flows back in the way everything in a [Group](Group.md) does, as far under it as what splits off from the [Pill](Pill.md). On the way back a long list gets lower too, so it goes up into the line. Give `view` a new name when the list becomes another one, like when someone goes further in. While they type it keeps its name, and only what is new comes into focus.

The ways to the pages go in its `start`, in a [Fold](Fold.md). The two are one [Group](Group.md): open, or `small`, this takes that button in and stands in its place. Hand on what `start` hears as `taken` and `into`. While that is open over this, set `over`, and it is the other way round.

It can stand further down as well, like in the `preview` of a [Side](Side.md), in the middle of a `Stack`. Say `foot`, and it is as wide as that has room for, and what it finds ends over the foot.

What changes the page behind it, like a menu to sort and filter, goes in its `tools`: bare [Button](Button.md)s before the one that closes it. They are only there while it is open, so at rest let `said` tell what is set.

There is no blur and no darkening behind any of it.

On a phone the open line takes the whole width: `whole` on the `Dock` has the rest of the strip step aside.

`small` leaves only a round button with its `icon` at rest, for where something else stands beside it on a phone. What stands before it goes in, unless it is `small="beside"`: then a [Fold](Fold.md) that says where you are stays next to it.
