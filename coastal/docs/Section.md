# Section

<!-- options: written by `bun run docs`, from the piece itself -->

One titled part of a page. A row runs past both edges and always settles on a card, a list fills the width in columns, and a whole one is as wide as the page.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `title` | `string` | required |  |
| `href` | `string` |  | The whole of it is there, and the title leads to it. |
| `list` | `boolean \| 'whole'` | `false` | As many columns one panel wide as fit, all in view, instead of a row that scrolls. `whole`: one column, for things that place themselves. |
| `shown` | `string` | `''` | Which of several rows this is, like a season. Another one comes into focus in its place, and `children` hears which to draw. |
| `at` | `number` | `0` | What a row starts at, counted from 0. What comes before it is there to scroll back to. |
| `end` | `Snippet` |  | What chooses between the rows, beside the title. Under it where that is too narrow. |
| `alone` | `boolean` | `false` | What chooses says it all, so the title is only heard. |
| `aside` | `boolean` | `false` | A side stays open next to it, so what is in it ends clear of that. Not on a screen too small for both. |
| `glides` | `boolean` | `false` | One sheet of glass goes from card to card in a row, to whichever is pointed at. For cards with that look, a concept. |
| `says` | `Snippet` |  | The title drawn in another way, with what the row is there for in it: a cover, faces, a `Sign`. `title` is still what a screen reader says. A concept. |
| `steps` | `boolean` | `false` | Two arrows beside the title that go on by as much as is in view. Not on a phone, where a finger does it. A concept. |
| `size` | `'half' \| 'normal' \| 'large'` | `'normal'` | How high its cards are. `half` is for two lines of them as high as one card. A concept. |
| `foot` | `boolean` | `false` | What is in it stands on one line at its foot, for things that are not as high as each other. A concept. |
| `high` | `1 \| 2 \| 3 \| 4` | `1` | How many lines a row has under each other. A `Rank` that `spans` takes all of them. A concept. |
| `instead` | `Snippet` |  | Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. |
| `children` | `Snippet<[shown: string]>` | required |  |

<!-- /options -->

## Use

One row of a page. Put any pieces in it, they line up and scroll together. However it is scrolled, a row settles: with a card at the page's edge, or at its end. A step of a mouse wheel or an arrow key goes one card on.

```svelte
<Section title="Carry on">{#each titles as title}<Card shape="wide" art={title.art} name={title.name} />{/each}</Section>
```

`list` is for rows, like notes or settings: all of them in view, in as many columns as fit.

`list="whole"` is one column as wide as the page, for what places itself, like a few `Stack`s.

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

While there is a [Rail](Rail.md), the title, a list and the end of a row keep clear of it. A row goes on under it as it scrolls.

Where a side stays open next to the page, `aside` keeps a list or a whole one clear of it. A sheet that goes on under the side, like a [Flow](Flow.md), does without.

### Rows of other kinds, a concept

- `says` draws the title with the reason in it: a cover, faces, a [Sign](Sign.md) or a [Cutout](Cutout.md). `title` is still what is heard, so keep it the same in words.
- `steps` puts two arrows at the end of the title. They go on by what is in view, and are gone where all of it is.
- `foot` stands everything on one line, and `high` puts several lines under each other, for a [Rank](Rank.md) or a [Strip](Strip.md).
- `size="large"` is for the one row of a page that counts most.
- `show(at)`, on the piece itself, brings the card at that place into view.

```svelte
<Section title="More like Night Ferry" steps>
  {#snippet says()}<Text role="title">More like</Text><Media size="control" name="" art={ferry.tall} /><Text role="title">Night Ferry</Text>{/snippet}
  …
</Section>
```
