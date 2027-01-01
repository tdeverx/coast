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
| `alone` | `boolean` | `false` | What chooses says it all, or the page does, so the title is only heard. |
| `aside` | `boolean` | `false` | A side stays open next to it, so what is in it ends clear of that. Not on a screen too small for both. |
| `says` | `Snippet` |  | The title drawn in another way, with what the row is there for in it: a cover, faces, a `Cutout`. `title` is still what a screen reader says. |
| `size` | `'normal' \| 'large'` | `'normal'` | How high its cards are. `large` is as high as a panel, as a large card is. In a `Side` a wide one is then as wide as that. With `list="cards"` they are as large in a `Side` as they are on a page. |
| `mark` | `string` |  | A small number after the title, to speak of it by, and its first one is where a link can go. Only for trying things out. |
| `foot` | `boolean` | `false` | What is in it stands on one line at its foot, for things that are not as high as each other. |
| `high` | `1 \| 2 \| 4` | `1` | How many lines a row has under each other. Two are together as high as one card. Four are for cards that are lines. A `Rank` that `spans` takes all of them. |
| `instead` | `Snippet` |  | Stands in its place while there is nothing in it: a `Waiting`, or an `Empty` that says why. Another snippet is another thing, so it comes into focus as the one before goes. |
| `onnear` | `() => void` |  | It is about to be on the screen, said once. The moment to ask for what is in it, with a `Waiting` in its place until then. |
| `onend` | `() => void` |  | Its end comes near, so what is still to come can be asked for. Without it while that is on its way, and it is asked again after. A row says so before its last card is in sight. |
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

With `bind:this`, `show(at)` brings one of a row into view, counted from 0, and `bring()` brings all of the section to the top of the page, for a link that is about it.

With `shown` one section holds several rows and shows one of them, like the seasons of a series. What chooses goes in `end`, and `at` is where a new row starts, so nobody scrolls to the episode they are at. Without it a row nobody has moved stays at its start, also when something comes in before its first card.

```svelte
<Section title="Episodes" shown={season} at={next}>
  {#snippet end()}<Segmented label="Season" options={seasons} bind:value={season} />{/snippet}
  {#snippet children(which)}{#each episodesOf(which) as one}<Card shape="wide" caption art={one.art} name={one.name} />{/each}{/snippet}
</Section>
```

With `alone` what is in `end` stands there without the title, for a page whose tabs already say where you are. The title is still its name for a screen reader. Without `end` there is no line for a title at all.

```svelte
<Section title="Backstage" list alone {end} shown={tab}>…</Section>
```

`instead` stands in the place of the row while there is nothing in it: a [Waiting](Waiting.md) with the shape of its cards, or an [Empty](Empty.md) that says why. The title stays. Take it away and the cards come into focus.

```svelte
<Section title="Carry on" instead={loading ? waiting : undefined}>…</Section>
```

A long page asks for a row when it comes near: `onnear` says so once, half a screen ahead. Until then the row holds its place with a `Waiting`.

```svelte
<Section title="Through the years" {onnear} instead={titles ? undefined : waiting}>…</Section>
```

The cards of a section belong together: while one is pointed at, the others step back.

Every row that has more than fits puts two [Arrow](Arrow.md)s at the end of its title, for as long as someone points at it or has the keyboard in it. They go on by as much as is in view. A finger does that itself, so it never gets them.

One that opens under a pointer, like a [Deck](Deck.md), lies over its neighbours on both sides until it has closed. The row does that for every piece that says how open it is in `--near`.

A row never has a progress line under it: that is only for the page of a title.

These rows are approved as they stand here. What stands under a card is its name and why it is in this row, unless its picture and the title of the row say that:

```svelte
<!-- A top ten: number one as large as the row, the rest as lines beside it. -->
<Section title="Top 10 movies" size="large" high={4}>
  <Rank as="step" spans><Card size="large" shape="wide" name={first.name} art={first.wide} /></Rank>
  {#each others as one}<Rank as="line" place={one.place}><Card place="side" name={one.name} art={one.tall} line={one.length} /></Rank>{/each}
</Section>
<Section title="Collections" foot>{#each collections as one}<Deck {...one} />{/each}</Section>
<Section title="Played a lot lately" foot>{#each albums as one}<Deck as="record" {...one} />{/each}</Section>
<!-- A row that opens further along, with its title cut out of the artwork of the show. -->
<Section title={show.name} at={next}>{#snippet says()}<Cutout text={show.name} art={show.wide} onclick={open} />{/snippet}…</Section>
<!-- A top ten with large numbers, days that are coming up, and decades. The number stands before the first card of its own. -->
<Section title="Top 10 this week">{#each titles as one}<Rank place={one.place} art={one.wide}><Card caption name={one.name} art={one.tall} line="31 plays" /></Rank>{/each}</Section>
<Section title="Coming up">{#each days as one}<Rank place={one.day} label="Tomorrow" art={one.wide}><Card caption name={one.name} art={one.tall} line="Season 4 starts" /></Rank>{/each}</Section>
<Section title="Through the years">{#each decades as { name, art, titles }}{#each titles as one, i}{#if !i}<Rank place={name} {art}><Card caption name={one.name} art={one.tall} line={one.year} /></Rank>{:else}<Card caption … />{/if}{/each}{/each}</Section>
<!-- A title named in the title of a row is cut out of its own artwork and opens it: more like one, what two have in common, or because you liked one. -->
<Section title="More like Night Ferry">{#snippet says()}<Text role="title">More like</Text><Cutout text={ferry.name} art={ferry.wide} onclick={open} />{/snippet}{#each like as one}<Card caption name={one.name} art={one.tall} line="At sea, one night" />{/each}</Section>
<!-- A mood, cut out of the picture pointed at. -->
<Section title="Pink skies">{#snippet says()}<Cutout text="Pink skies" art={pointed.wide} href="#pink-skies" />{/snippet}…</Section>
<!-- The one row of a page that counts most. -->
<Section title="Don’t miss" size="large">{#each few as one}<Card caption name={one.name} art={one.tall} line="Drama, 1 hr 54 min" />{/each}</Section>
<Section title="You gave these 5 stars" shown={String(stars)}>{#snippet says()}<Text role="title">You gave these</Text><Rating label="Which rating" bind:value={stars} />{/snippet}…</Section>
<!-- A ticket for every watch party someone was at. -->
<Section title="Nights with friends">{#each parties as { title, ...one }}<Stub {...one} art={title.tall}><Card name={title.name} art={title.tall} onclick={open} /></Stub>{/each}</Section>
<!-- What is over in time. The time is a button that goes half an hour further on, and the row follows it. -->
<Section title="Over by 23:00" shown={String(until)}>{#snippet says()}<Text role="title">Over by</Text><Button icon="clock" label={clock(until)} onclick={later} />{/snippet}{#each inTime as one}<Card caption name={one.name} art={one.tall} line="Over at 22:58" />{/each}</Section>
<!-- What comes before the next one, in its order. All are one size, and the line says how much it is needed. -->
<Section title="Before Winterkeep is back">{#snippet says()}<Text role="title">Before</Text><Cutout text={next.name} art={next.wide} onclick={open} /><Text role="title">is back</Text>{/snippet}{#snippet end()}<Text quiet>In 12 days</Text>{/snippet}{#each before as one}<Card caption name={one.name} art={one.tall} line="Don’t skip it" />{/each}</Section>
<!-- A wall for every network or studio, seen through its name. Then what is on tonight. -->
<Section title="Networks">{#each networks as one}<World as="wall" {...one} onclick={open} />{/each}</Section>
<Section title="Studios">{#each studios as one}<World as="wall" {...one} onclick={open} />{/each}</Section>
<Section title="On tonight"><Guide {channels} start={1140} now={1222} says={clock}>…</Guide></Section>
```

While there is a [Rail](Rail.md), the title, a list and the end of a row keep clear of it. A row goes on under it as it scrolls. With no blur at all (`blurs.none`) it runs out into the page there, so nothing on a card stands behind an icon of the rail.

Where a side stays open next to the page, `aside` keeps a list or a whole one clear of it. A sheet that goes on under the side, like a [Flow](Flow.md), does without.

`says` draws the title in another way, like with a name cut out of its artwork in it. `size="large"` is as high as a panel, for the one row of a page that counts most, `foot` for things that are not as high as each other, and `high` for a row with several lines, where 2 is still a concept. `mark` is a small number after the title, only for a page where things are tried out.
