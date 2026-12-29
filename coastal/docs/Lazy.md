# Lazy

<!-- options: written by `bun run docs`, from the piece itself -->

A list that can get long. Only what is on and near the screen exists, so a thousand things cost as much as twenty. Nothing jumps: what is not there yet has its room kept, and when it turns out to be higher or lower, the scroller goes along. The browser leaves that to the list: what stands under it, like a row that says more is coming, does not take the page along with it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | For a screen reader. |
| `items` | `T[]` | required | All of them, in the order they stand. |
| `key` | `(item: T) => string` | required | What tells one from another, and stays the same when it changes. |
| `kind` | `(item: T) => string` | `() => ''` | Things of one kind are about as high, like the days between the rows. It makes a better guess of what is not there yet. |
| `gap` | `'tight' \| 'nest' \| 'gap' \| 'section'` | `'gap'` | What stands between them. |
| `scroller` | `HTMLElement` | `$bindable()` | What it scrolls in: the nearest thing round it that does. |
| `grows` | `boolean` | `false` | What comes or goes grows and shrinks where it stands, and so does one that gets another place. For pictures alone, not for glass. Without it one that gets another place glides there. |
| `heights` | `Map<string, number>` | `new Map()` | What was measured, for whoever comes back to it later: hand the same one over again, and it is as long as it was right away. |
| `onmove` | `() => void` |  | Something glides to another place right now. For what stands next to one of them. |
| `onlaid` | `() => void` |  | Everything has its place, before the screen shows it. The moment to scroll somewhere, like to where someone was. |
| `onend` | `() => void` |  | Less than a screen and a half is left of it, so what is still to come can be asked for. Said again whenever it changed and that is still so. |
| `onat` | `(key: string) => void` |  | Another one stands at the top now: where someone scrolled to, or where `show` went, also when the end of the page keeps it lower. |
| `children` | `Snippet<[item: T]>` | required | Draws one. |

<!-- /options -->



## Use

Anything that can grow: a history, requests, search results, a queue. Only what is on and near the screen exists. It scrolls in the nearest thing round it that does, like a `Side` or a `Scroll`.

```svelte
<Lazy label="Requests" items={requests} key={(request) => request.id}>
  {#snippet children(request)}<Surface material="glass" size="row" nest>…</Surface>{/snippet}
</Lazy>
```

`key` has to stay the same for as long as it is the same thing. Things may have any height, and it may change. Give a `kind` when some are much lower than others, like the days between the rows of a `Timeline`.

The list holds the space above and below what is on screen. Each row keeps its own height. Neither measurement is passed down to the contents when someone scrolls.

Rows span the width of the list. When that changes, the list forgets the old heights so words can wrap again. While empty it watches its own width. Once rows are present, their sizes tell it when to measure again.

It opens with only what can be seen, and makes a quarter of a screen more at both ends once it has settled. What is further off than twice that is taken away, except the one that has the keyboard. Its room stays, so the scroller is always as long as the whole list. When something above turns out to be higher or lower than was guessed, the scroller goes along and nothing in sight moves.

Something new in sight opens its room and comes into focus. What comes in elsewhere is simply there. When the order changes, everything in sight glides to its new place. With `grows`, for pictures alone, what comes, goes or changes places grows and shrinks where it stands, and only the rest glides.

A screen reader is told how many there are and which one this is. The browser's own search on a page only finds what has been made, so an app gives a long list a search of its own.

For a list without an end, ask for more in `onend`. Hand it a `Map` as `heights` that outlives the page, and whoever comes back finds it as long as it was, so the browser can put them back where they were.

To open somewhere else than at the top, scroll there in `onlaid`, which is called before the screen shows anything. `place(key)` says where one stands, there or not:

```svelte
<Lazy bind:this={list} bind:scroller {items} {key} label="History" onlaid={() => { if (!moved) scroller?.scrollTo({ top: list?.place('now')?.top }); }}>…</Lazy>
```

To go to one of them later on, like to a letter, call `show(key)`. It stands at the top at once, and stays there while what is above it is being measured, until someone scrolls themselves.
