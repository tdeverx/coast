# Hero

<!-- options: written by `bun run docs`, from the piece itself -->

A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns: its picture, its trailer without a sound, its picture once more, and on to the next. It waits while it is out of sight, while something covers it or a side is open, and while someone is at it. It also stands further down between the rows: across the whole page, or as a card, a few of them in a row.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `titles` | `Featured[]` | required | What it shows. With more than one they take turns, in this order. |
| `shown` | `number` | `$bindable(0)` | Which of them, counted from 0. |
| `place` | `'top' \| 'across' \| 'card'` | `'top'` | On top of the page, or between its rows. `across` runs to both edges of the page and is for one title. A `card` stands in a `Section`, alone or with others, and answers like every `Card`: glass eases in over it, it lifts, and the ones beside it step back. Between the rows only pictures are shown, no trailers. |
| `covered` | `boolean` | `false` | Something lies over it, like a film or an open search. Everything in it waits. |
| `full` | `boolean` | `false` | As high as the screen, for a page that has nothing under it, like one that did not load. |
| `hold` | `number` | `lasts.glance` | How long a picture stays, before its trailer and after it, in seconds. |
| `menu` | `Snippet` |  | `Cell`s, on a right click or a long press. The same ones as behind the More button in `actions`. |
| `onopen` | `(title: Featured) => void` |  | What a press anywhere on it does, for one between the rows. The same as its main button. |
| `onplace` | `(id: string, seconds: number) => void` |  | Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. |
| `actions` | `Snippet<[title: Featured]>` |  | The `Button`s for a title: the main one first, on clear glass, then icons without glass. |
| `row` | `Snippet` |  | A row of its own at its foot, on the same picture: a `Section` with `Card`s, like the episodes or more like it. For `across`, which grows by it. |

<!-- /options -->

## Use

The first thing on a page, for one title or for a few that take turns. Hand it what there is of a title and it finds the place: what belongs to it, its logo or name, facts, story and a few words beside the buttons. What is left out leaves no gap.

```svelte
<Hero titles={[{ id: 'saltglass', name: 'Saltglass', art, tint, facts: ['Film', '2026'], story, note: 'On your watchlist' }]} bind:shown {covered}>
  {#snippet actions(title)}
    <Button material="clear" icon="info" label="Learn more" href={pageOf(title.id)} />
    <Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => keep(title.id)} />
  {/snippet}
</Hero>
```

- **Buttons**: one main one on clear glass (`material="clear"`) with an icon and a word, then up to three icons without glass (`material="none"`), then More.
- **Turns**: a picture stays `hold` seconds, then its trailer plays to its end without a sound, then its picture is back for as long again. Without a trailer it moves on after twice `hold`. One title alone stops there.
- **Trailer**: hand over `src`, and in `part` which part of the video is film, so its black bars stay out of sight. While either is still being looked up, say `wait`. The picture stays until everything is ready, and comes back when the trailer pauses, ends or fails.
- **Waits**: while less than a third of it is in sight, while the window is in the back, while a menu or a dialog is open, while the keyboard is on it, and while `covered` says that something lies over it. For someone who asked for less movement nothing starts until they press play.
- **Going on elsewhere**: `onplace` says where a trailer is. Hand that to the next `Hero` as `trailer.from`.
- **Cropped**: a picture and a trailer always fill it, whatever their shape. There are never bars, also not those that are in the video itself.
- **Height**: always `--size-hero`, unless it is `full`, whatever it shows, so nothing under it moves. The words stand on the buttons and a longer name grows upwards. The note takes two lines at most, so the buttons stay where they are.
- **Blur and dark**: its own, measured from Everyday Coast's hero as the page draws it. How much and where is `onPicture` in `tokens/materials.ts`, the one place that does not follow the kit's curve. The blur goes on past the left of the picture by `--space-section`, and so does the picture. For a `card` the dark is the shade there is everywhere else, so the card keeps its edge. Under the words the picture keeps its light and loses its detail. It adds no dark for a light picture, so pick one that white words can be read on.
- **No picture**: then a glow in its `tint`. Without a tint it glows in blue.
- **Nothing to show**: a page that is empty, did not load or does not exist is one `full` hero, on a `Page` without sections, with a `sky`, a name, a story and the button that helps. Its story is there on a phone too. See [Sky](Sky.md).
- **Loading**: a title with `loading` and `sky: 'dawn'` shows where the words and the buttons will be. When the real one comes, the sky gives way to its picture.

### Between the rows

The same piece further down a page, for something worth stopping at. It shows pictures only: no trailer plays there, so the glass on it has nothing to follow.

```svelte
<Page {hero}>
  <Section title="New to you">…</Section>
  <Hero place="across" titles={[film]} {menu} onopen={open} {actions} />
  <Section title="Universes">
    {#each universes as universe (universe.id)}<Hero place="card" titles={[universe]} onopen={open} {actions} />{/each}
  </Section>
</Page>
```

- **`across`** runs to both edges of the page, for one title. It stands between two `Section`s and needs no heading, its name is one.
- **`card`** stands in a `Section`, as many as there are. It has the corners of a [Card](Card.md) and its wide shape, larger. On a phone it is as wide as the page has room for.
- **Pressing it** anywhere but on a button does `onopen`, like on a card. A `card` takes the tint, lifts and gives under the hand too. One that runs off both sides has no edge to lift by, so it stays as it is, and only its buttons answer.
- **`row`** gives one `across` a row of its own at its foot, on the same picture: a `Section` with `Card`s, like the episodes or more like it. It grows by as much as the row is high. A card in it has its own menu.
- **`menu`** opens on a right click or a long press. Give the same one to the More button in `actions`.
- **Many titles as one**, like a universe: a name, a picture and how many there are in `facts`, with one button to see them all.
- The note is for `across`. On a card the title of the `Section` says why they are there.

While there is a [Rail](Rail.md), its words and buttons keep clear of it, and its picture goes on under it.
