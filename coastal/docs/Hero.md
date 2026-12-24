# Hero

<!-- options: written by `bun run docs`, from the piece itself -->

A picture to every edge with words standing on the foot of it, and what you can do. One title, or a few that take turns: its picture, its trailer without a sound, its picture once more, and on to the next. It waits while it is out of sight, while something covers it or a side is open, and while someone is at it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `titles` | `Featured[]` | required | What it shows. With more than one they take turns, in this order. |
| `shown` | `number` | `$bindable(0)` | Which of them, counted from 0. |
| `covered` | `boolean` | `false` | Something lies over it, like a film or an open search. Everything in it waits. |
| `full` | `boolean` | `false` | As high as the screen, for a page that has nothing under it, like one that did not load. |
| `hold` | `number` | `5` | How long a picture stays, before its trailer and after it, in seconds. |
| `onplace` | `(id: string, seconds: number) => void` |  | Where a trailer is, in seconds, a few times a second and when it stops, to hand to the next place that shows this title. |
| `actions` | `Snippet<[title: Featured]>` |  | The `Button`s for a title: the main one first, on clear glass, then icons without glass. |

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
- **Height**: always `--size-hero`, unless it is `full`, whatever it shows, so nothing under it moves. The words stand on the buttons and a longer name grows upwards. The note takes two lines at most, so the buttons stay where they are.
- **Blur and dark**: a `Veil`. Under the words the picture keeps its light and loses its detail. It adds no dark for a light picture, so pick one that white words can be read on.
- **No picture**: then a glow in its `tint`. Without a tint it glows in blue.
- **Nothing to show**: a page that is empty, did not load or does not exist is one `full` hero, on a `Page` without sections, with a `sky`, a name, a story and the button that helps. Its story is there on a phone too. See [Sky](Sky.md).
- **Loading**: a title with `loading` and `sky: 'dawn'` shows where the words and the buttons will be. When the real one comes, the sky gives way to its picture.
