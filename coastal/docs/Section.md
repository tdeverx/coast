# Section

<!-- options: written by `bun run docs`, from the piece itself -->

One titled part of a page. A row runs past both edges and always settles on a card, a list fills the width in columns, and a whole one is as wide as the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `href` | `string` |  | The whole of it is there, and the title leads to it. |
| `list` | `boolean \| 'whole' \| 'cards'` | `false` | As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. `cards`: `Card`s of one shape, side by side across the whole width, smaller in a `Side` like every card there. |
| `shown` | `string` | `''` | Which of several rows this is, like a season. Another one comes into focus in its place, and `children` hears which to draw. |
| `at` | `number` | `0` | What a row starts at, counted from 0. What comes before it is there to scroll back to. |
| `end` | `Snippet` |  | What chooses between the rows, beside the title. Under it where that is too narrow. |
| `alone` | `boolean` | `false` | What chooses says it all, so the title is only heard. |
| `aside` | `boolean` | `false` | A side stays open next to it, so what is in it ends clear of that. Not on a screen too small for both. |
| `instead` | `Snippet` |  | Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. |
| `onend` | `() => void` |  | Its end comes near, so what is still to come can be asked for. Without it while that is on its way, and it is asked again after. For a `list`. |
| `children` | `Snippet<[shown: string]>` | required |  |

<!-- /options -->

## Use

One row of a page. Put any pieces in it, they line up and scroll together. However it is scrolled, a row settles: with a card at the page's edge, or at its end. A step of a mouse wheel or an arrow key goes one card on.

```svelte
<Section title="Carry on">{#each titles as title}<Card shape="wide" art={title.art} name={title.name} />{/each}</Section>
```

`list` is for rows, like notes or settings: all of them in view, in as many columns as fit.

`list="cards"` is for all of something, like a whole library: `Card`s of one shape from edge to edge. As many stand beside each other as come closest to their usual size, all a little smaller or larger. When there are more than were asked for, `onend` hears that its end comes near. Leave it out while they are on their way and once all are there.

```svelte
<Section title="Movies" list="cards" onend={busy || all ? undefined : more}>{#each titles as title}<Card art={title.art} name={title.name} />{/each}</Section>
```

`list="whole"` is one column as wide as the page, for what places itself, like a few `Stack`s.

In a [Side](Side.md) a row runs on past it too: what scrolls away goes out of focus and runs out where the blur behind the side does, instead of being cut off.

With `href` the title leads to the whole of it, and a quiet arrow says so.

With `shown` one section holds several rows and shows one of them, like the seasons of a series. What chooses goes in `end`, and `at` is where a new row starts, so nobody scrolls to the episode they are at.

```svelte
<Section title="Episodes" shown={season} at={next}>
  {#snippet end()}<Segmented label="Season" options={seasons} bind:value={season} />{/snippet}
  {#snippet children(which)}{#each episodesOf(which) as one}<Card shape="wide" caption art={one.art} name={one.name} />{/each}{/snippet}
</Section>
```

With `alone` what is in `end` stands there without the title, for a page whose tabs already say where you are. The title is still its name for a screen reader.

```svelte
<Section title="Backstage" list alone {end} shown={tab}>…</Section>
```

`instead` stands in the place of the row while there is nothing in it: a [Waiting](Waiting.md) with the shape of its cards, or an [Empty](Empty.md) that says why. The title stays. Take it away and the cards come into focus.

```svelte
<Section title="Carry on" instead={loading ? waiting : undefined}>…</Section>
```

The cards of a section belong together: while one is pointed at, the others step back.

While there is a [Rail](Rail.md), the title, a list and the end of a row keep clear of it. A row goes on under it as it scrolls.

Where a side stays open next to the page, `aside` keeps a list or a whole one clear of it. A sheet that goes on under the side, like a [Flow](Flow.md), does without.
