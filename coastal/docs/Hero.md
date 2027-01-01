# Hero

<!-- options: written by `bun run docs`, from the piece itself -->

A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns: its picture, its trailer without a sound, its picture once more, and on to the next. That one slides over it as a layer, and a hand can hold it on the way. It waits while it is out of sight, while something has the whole screen or covers it, while a side is open, and while someone is at it. It also stands further down between the rows, across the whole page. A few of them in a row are large `Card`s.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `titles` | `Featured[]` | required | What it shows. With more than one they take turns, in this order. |
| `shown` | `number` | `$bindable(0)` | Which of them, counted from 0. |
| `place` | `'top' \| 'across'` | `'top'` | On top of the page, or between its rows. `across` runs to both edges of the page and is for one title. Between the rows only pictures are shown, no trailers. |
| `covered` | `boolean` | `false` | Something else lies over it or plays on it, like a card that has grown. Everything in it waits. What has the whole screen it sees by itself. |
| `silent` | `boolean` | `false` | Something else is heard, like a film in the small player. Its trailers have no sound for as long. |
| `full` | `boolean` | `false` | As high as the screen, for a page that has nothing under it, like one that did not load. |
| `hold` | `number` | `lasts.glance` | How long a picture stays, before its trailer and after it, in seconds. |
| `menu` | `Snippet` |  | `Cell`s, on a right click or a long press. The same ones as behind the More button in `actions`. |
| `onopen` | `(title: Featured) => void` |  | What a press anywhere on it does, for one between the rows. The same as its main button. |
| `onplace` | `(id: string, seconds: number) => void` |  | Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. |
| `actions` | `Snippet<[title: Featured]>` |  | The `Button`s for a title: the main one first, on clear glass, then icons without glass. |
| `row` | `Snippet` |  | A row of its own at its foot, on the same picture: a `Section` with `Card`s, for context, like what is in a collection. For `across`, which grows by it. |

<!-- /options -->

## Use

The first thing on a page, for one title or for a few that take turns. Hand it what there is of a title and it finds the place: what belongs to it, its logo or name, which part of it, facts, story and a few words beside the buttons. What is left out leaves no gap.

```svelte
<Hero titles={[{ id: 'saltglass', name: 'Saltglass', art, tint, facts: [{ label: 'Movie', href: '/movies' }, '2026'], story, note: 'On your watchlist' }]} bind:shown {covered}>
  {#snippet actions(title)}
    <Button material="clear" icon="info" label="Learn more" href={pageOf(title.id)} />
    <Button bare material="none" icon="bookmark" label="Keep for later" onclick={() => keep(title.id)} />
  {/snippet}
</Hero>
```

- **Facts**: words, or a `Fact` with an `href` or an `onclick` for one that leads somewhere, like what kind it is, a genre or a match. Those are a [Link](Link.md) without its arrow, so the line looks the same and each answers when it is pointed at. What does not fit on the one line is not there, by keyboard either.
- **Which part of it**: `part` stands under the logo or the name, as large as the title of a row, like the name of an episode under the logo of its show. The show then isn't in `path` too, so nothing is said twice.
- **What it belongs to**: `path` stands over the name, as words or as parts like `[{ label: 'Harbour Light', href: '/harbour-light' }, { label: 'Season 2', href: '/harbour-light/2' }, 'Episode 3']`. They stand as far apart as the facts, and a part that leads somewhere is the same link as a fact.
- **Buttons**: one main one on clear glass (`material="clear"`) with an icon and a word, then up to three icons without glass (`material="none"`), then More.
- **Turns**: a picture stays `hold` seconds, then its trailer plays to its end without a sound, then its picture is back for as long again. Without a trailer it moves on after twice `hold`. One title alone stops there.
- **From one to the next**: as layers, on `push`, like [Pages](Pages.md). The next one slides over from the side it is on, and the one before goes back a little and dims. Its trailer goes along as it stood. The buttons and the words beside them stay and change halfway. With less movement the one fades into the other.
- **By hand**: with a few titles a finger, a mouse or two fingers on a trackpad hold the next one anywhere on its way. A third of the way or a flick goes on, less goes back. A mouse starts beside the buttons, a finger anywhere. The pictures on both sides load ahead for that. When `shown` or `titles` change from outside, it fades.
- **Trailer**: hand over `src`, and in `part` which part of the video is film, so its black bars stay out of sight. While either is still being looked up, say `wait`. The picture stays until everything is ready, and comes back when the trailer pauses, ends or fails.
- **Waits**: while less than a third of it is in sight, while the window is in the back, while a menu or a dialog is open, while the keyboard is on it, while something has the whole screen, like a player or a book, and while `covered` says that something else lies over it. The first it sees by itself, from what [Frame](Frame.md) says about its layer, so a page never has to pass that on. A hero on the stage itself, like the next episode at the end of one, goes on. For someone who asked for less movement nothing starts until they press play.
- **Sound**: off until someone turns it on. Say `silent` while something else is heard, like a film in the small player. It has no sound for as long, and the button for it is out of use. After that it is as they had it.
- **Under a side**: while a [Side](Side.md) is open nothing takes a turn, so the buttons for that go out of focus. The side's words would stand on top of them.
- **Going on elsewhere**: `onplace` says where a trailer is. Hand that to the next `Hero` as `trailer.from`.
- **Cropped**: a picture and a trailer always fill it, whatever their shape. There are never bars, also not those that are in the video itself.
- **Height**: always `--size-hero`, unless it is `full`, whatever it shows, so nothing under it moves. On a screen lower than that, like a phone on its side, it is as high as the screen, so its buttons are always in sight. The words stand on the buttons and a longer name grows upwards. The story takes two lines at most, as wide as other text to read, and ends in dots. A page that has more of it puts all of it in its About section at the foot, on every screen. The note takes two lines at most too, so the buttons stay where they are.
- **Blur and dark**: its own, measured from Everyday Coast's hero as the page draws it. How much and where is `onPicture` in `tokens/materials.ts`, the one place that does not follow the kit's curve. The blur goes on past the left of the picture by `--space-section`, and so does the picture. Under the words the picture keeps its light and loses its detail. It adds no dark for a light picture, so pick one that white words can be read on.
- **No picture**: then a glow in its `tint`. Without a tint it glows in blue.
- **Nothing to show**: a page that is empty, did not load or does not exist is one `full` hero, on a `Page` without sections, with a `sky`, a name, a story and the button that helps. Its story is there on a phone too. See [Sky](Sky.md).
- **Loading**: a title with `loading` and `sky: 'dawn'` shows where the words and the buttons will be. When the real one comes, the sky gives way to its picture.

### Between the rows

The same piece further down a page, for something worth stopping at. It shows pictures only: no trailer plays there, so the glass on it has nothing to follow.

```svelte
<Page {hero}>
  <Section title="New to you">…</Section>
  <Hero place="across" titles={[film]} {menu} onopen={open} {actions} />
  <Section title="Worlds">
    {#each worlds as { id, name, art, many } (id)}<Card size="large" shape="wide" {name} {art} line={`${many} titles`} onclick={() => open(id)} />{/each}
  </Section>
</Page>
```

- **`across`** runs to both edges of the page, for one title. It stands between two `Section`s and needs no heading, its name is one.
- **Its top** runs into the page like its foot does: the same dark from `onPicture`, turned around, so it is sharp at the right and gone towards the left. On a narrow screen the dark goes over the whole picture already, and nothing is added.
- **A few of them**, or many titles as one, like a world, are large [Card](Card.md)s in a `Section`.
- **Pressing it** anywhere but on a button does `onopen`, like on a card. It runs off both sides and has no edge to lift by, so it stays as it is, and only its buttons answer.
- **`row`** gives one `across` a row of its own at its foot, on the same picture: a `Section` with `Card`s, for context, like what is in a collection. It grows by as much as the row is high. A card in it has its own menu.
- **`menu`** opens on a right click or a long press. Give the same one to the More button in `actions`.

While there is a [Rail](Rail.md), its words and buttons keep clear of it, and its picture goes on under it.

### Someone, or a place

- **`face`** in a title stands over its name as a circle, `--size-dial` high, with how they are as a dot. For a person and for a profile.
- **`cover`** in a title is for what has only a cover: a [Cover](Cover.md) stands on the side away from the words, over its own colours. For an album or a book.
- **`wall`** in a title are posters in place of a picture, as a leaning [Wall](Wall.md). For a network or a studio. Its `logo` stands in place of its name, and is made readable where it would be lost, see [Title](Title.md).
