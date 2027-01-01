# Card

<!-- options: written by `bun run docs`, from the piece itself -->

The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge. Under a pointer or the keyboard it lifts, and what you can do with it comes up.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. |
| `art` | `string \| string[]` |  | Its picture, or several to try in turn, see `Media`. |
| `wall` | `string[]` |  | In place of `art`, on a `large` one: posters as a wall behind its name, for what has no picture of its own but many titles, like a club. It scrolls while someone points at it, see `Wall`. |
| `picture` | `Snippet` |  | In place of `art`: what draws the picture, for a card that is cut another way, like in a `Strip` or a `Guide`. |
| `icon` | `IconName` |  | What it is, like a film or a book. It stands where the picture is missing, and without one the name does. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person. |
| `size` | `'small' \| 'card' \| 'large' \| 'alone'` | `'card'` | `large` is for the few worth stopping at, wide and in a `Section` of their own: as high as a panel, never wider than the page has room for. It always has its name `inside`. `alone` is for the one at the top of what is about it, like someone's picture: in the middle, half as wide as the side wherever it stands, with room round it. `small` is for where very many stand together. |
| `logo` | `string` |  | Its name as a picture, see-through round it. Only on a large one, a smaller one has no room for it. |
| `caption` | `boolean \| 'inside'` |  | The name under the picture, for a picture that does not say it itself, or `inside` it, in its foot. |
| `line` | `string` |  | One line under the name, like which episode. Only with `caption`. |
| `by` | `By` |  | Whose doing this card is about, on a line under that. Their name leads to them, the rest of the card to the title. Only with the name under it. |
| `leads` | `{ icon: IconName; label: string; pressed?: boolean; onclick?: () => void }` |  | What a press on it does, said on a button in the foot of a `large` one, like Learn more. It is always there, and does the same as the card. With an `onclick` of its own it is the first thing to do with it instead, and what opens the card stands in `does`, an `info` as everywhere. `pressed` for one that stays on. |
| `across` | `boolean` | `false` | A `large` one takes the whole width of what it stands in, at the page's usual distance from its sides: the feature row as a card. For one thing a `Section` is about, with `list="whole"`. |
| `nest` | `Snippet<[above: boolean]>` |  | What was said about it, standing in its foot: a `Bubble` or a few. In one that goes `across` they stand at its far end, as wide as a panel. It is pressed by itself, the rest of the card opens the card. It receives `above` when the two must share a column. Give it just the latest message there. |
| `does` | `Snippet` |  | `Button`s without glass, beside the one it `leads` with, on a `large` one: what else to do with it. In place of the `action` in the middle, which would be in the way of a trailer. |
| `aloud` | `Snippet` |  | A `Button` at the other end of that line, like the sound of its trailer. |
| `trailer` | `{ src: string; part?: Part; play: boolean; sound?: boolean; onplay?: () => void; onend?: () => void; onfail?: () => void }` |  | Plays over its picture while `play` is on, on a `large` one. See `Trailer`. |
| `hushed` | `boolean` |  | Everything on the picture steps aside, so there is only the picture or its trailer. Taken away again, it comes back into focus. Leave it out for one that never does. |
| `badges` | `CardBadge[]` | `[]` | Everything there is to say about it now. See `elements/card.ts`. |
| `corners` | `Corners` | `{}` | Which of those stand where. This is what a person sets, once for all cards of a kind. |
| `slim` | `boolean` | `false` | It is as narrow as one button now, like a closed `Strip`: nothing comes up in its middle or beside its badge. A right click and a long press still open its menu. |
| `action` | `{ icon: IconName; label: string; onclick: () => void }` |  | The one thing to do with it right here, in the middle. A finger finds it in the menu. |
| `menu` | `Snippet` |  | `Cell`s, behind a button in the corner, a right click or a long press. Without `href`, `onclick` and `action` a press on the card opens it too. |
| `place` | `'page' \| 'side' \| 'search'` | `'page'` | On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape and what it knows. |
| `kind` | `string` |  | What it is, like Movie. A search finds all sorts, so there it says so. |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` |  | Another one beside it is pointed at. Cards in a `Section` know that by themselves. |
| `same` | `string` |  | Two in a row with the same word here are the same title: pointed at one, the other does not step back either. |
| `as` | `'near' \| 'held'` |  | Looks as if it is pointed at or held down, for a page that shows how that looks. |
| `href` | `string` |  |  |
| `onclick` | `(event: MouseEvent) => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. |
| `onrest` | `(picture: HTMLElement, on?: HTMLElement) => void` |  | Someone stays on it for two seconds: a pointer that lies still, or the keyboard. Hears its picture, and what was under the pointer if that does something itself. |
| `out` | `boolean` | `false` | It is out of its row, larger, see `Grows`. Its place stays as it was, and there is nothing of it to see there. |

<!-- /options -->

# Card

## Use

Every title someone can open, whatever it is. A new kind of artwork is a new `shape`, never a new card. A picture that is part of something else, like a face in a row, is a [Media](Media.md).

```svelte
<Card name={film.name} art={film.poster} badges={known(film)} {corners} action={{ icon: 'play', label: 'Play', onclick: play }} {menu} onclick={open} />
<Card shape="wide" name={show.name} art={show.still} caption line="Season 2, episode 4" onclick={open} />
```

- Under a pointer or the keyboard the card lifts, gets a sheet of glass over it, and `action`, as the large button, and the button for `menu` come into focus. They are glass, so they are only made then.
- A finger opens the card with a tap and the same `menu` with a long press. Put the `action` in the menu too, or a finger cannot reach it.
- A card that leads nowhere and has only a `menu` opens that on a press or a tap anywhere on it, for something to be answered about and not opened, like a genre.
- While a menu of it is open, from its button, a badge or a right click, the card stays as it was: lifted, with its glass and its buttons.
- `caption` is for a picture that does not say its own name, like a still or an album. A poster does.

### Alone

```svelte
<Card size="alone" shape="circle" {name} art={face} action={{ icon: 'image', label: 'Change the picture', onclick: change }} onclick={change} />
```

- The one at the top of what is about it, in place of a [Profile](Profile.md) where the picture itself is what someone came for. It has no name under it: that is a line further down.
- A finger never sees the `action`, so let a press on the card do the same.

### Large

```svelte
<Section title="Worth a look">
  {#each few as { id, name, logo, still, facts } (id)}<Card size="large" shape="wide" {name} {logo} art={still} line={facts.join(', ')} {menu} onclick={() => open(id)} />{/each}
</Section>
```

- `size="large"` is for a few worth stopping at between the rows, or for many titles as one, like a collection. It is the same card as high as a panel, so it lifts, is picked and has its badges and its menu like every other. On a phone it is as wide as the page has room for.
- Its name always stands in its foot, as its `logo` where it has one, and the `line` under it stays: that is what is always true, like its year and how long it is.
- What has many titles and no picture of its own, like a club, hands their posters over as `wall`: the same [Wall](Wall.md) a studio has behind its name, scrolling while someone points at the card.
- One title across the whole page is a [Hero](Hero.md).
- With a `trailer` it plays that over its picture. What else to do with the title then goes beside `leads`, as `does`, so nothing stands in the middle of the trailer, and the button for its sound is `aloud`. `hushed` takes the words and buttons off while someone only watches.
- Any size hears `onrest` when someone stays on it. A card in a row can then grow into a large one, see [Grows](Grows.md).

### In a row, in a list and picked

- How it answers and says it is picked is the same on every shape, see [Look](Look.md). While one is pointed at, the others of its [Section](Section.md) step back by themselves. Where cards stand in something else, the page sets `aside` on those, and `onpoint` says which one it is.
- `same` is for a title that stands in a row twice, like in the top ten of two people: pointed at in one place, it stays lit in the other.
- `place` makes it a line, for the side or for what a search found. It keeps its shape and its badges, there without glass. In a search it says its `kind`.
- A list is split by type: one group for each, so all pictures in it have one shape and the names line up. In the side each group is its own [Cells](Cells.md) with a title, in a search they share one glass with the same title over each.
- A badge with `sign` has a [Sign](Sign.md) for an icon, like a pie that fills. Its `tone` colours it as it does an icon.
- A circle has no corners, so it has two places: one in the middle on top, one in the middle of its foot. The lists of left and right become one there, left first (`poles`), so the same `corners` work for every shape. When the menu button comes up, the badge on top moves over and the two stand in the middle together.
- A number in a badge turns like a counter when it changes, like 38 min to 37 min. Any other words go out of focus. See [Changing](Changing.md).
- `picked` is only there while someone picks several.
- `by` stands under the caption, for what somebody did with it or sent. See [Named](Named.md).
- `caption="inside"` stands the name in the foot of the picture, on every shape. What someone put in the corners at the foot goes up there, after what is above it.

### Badges

A badge says something that is different for this person, or now: their rating, how much is left, who else saw it. What is always true, like the year, is no badge. Leave one out when there is nothing to say, instead of saying so.

```svelte
<Card {name} {art}
  badges={[{ id: 'left', label: '38 min left' }, { id: 'rating', label: '4.5', icon: 'star', on: true }, { id: 'friends', label: 'June and Sol', faces }]}
  corners={{ 'top-left': ['left'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] }} />
```

- `badges` is everything there is to say about this title. `corners` is what a person chose, one for all cards of a kind. A corner shows the first in its list that has something to say.
- `moved(corners, 'top-left', ids)` gives a corner its badges and takes them out of the others, for a page where someone sets this. One [Picker](Picker.md) for each corner does it.
- Two badges beside each other that do not fit, like on a small poster or once the menu button comes up, drop their words step by step: first those with `bare: 'tight'`, whose icon says enough, then the one on the right, then both. One by itself that is wider than its card does the same. The words are still said to who points at it or listens.
- A badge with a `menu` answers like every button: it lifts under a pointer, gives when it is held down, and opens what is behind it, like the stars behind a rating. A finger has no pointing, so a tap opens the same. One with nothing behind it only says something, stays still, and what is under it is pressed.
- A badge with `faces` shows the first two and counts the rest. `of` says how many there are when not everyone has a face here. As a line in the `side` its faces stand last and still open their `menu`, while the rest of the line opens the title.
- The badge at the top right makes room when the menu button comes up.
- Badges only exist on and near the screen, because glass costs for as long as it is there.

### Across, with what was said in it

```svelte
<Section title="Lanterns" list="whole">
  <Card size="large" shape="wide" across name="Lanterns" {logo} art={still} leads={{ icon: 'info', label: 'Learn more' }} onclick={open}>
    {#snippet nest(above)}<Group down>{#each lines.slice(above ? -1 : -3) as line (line.id)}<Bubble {line} lines={2} onclick={read} />{/each}</Group>{/snippet}
  </Card>
</Section>
```

- `across` is the feature row as a card: a `large` one that takes the whole width of what it stands in, at the page's usual distance from its sides, with its corners, its lift and its menu like every card. Its picture is cut to fit. It stands alone in a `Section` with `list="whole"`.
- `nest` stands at its far end, from the foot up, a panel wide. However short the lines are, they keep the same distance from that side. Put a `Stack` and a `Group` with `end` in it, and give each `Bubble` `at="right"`, so faces, words and times line up on that side; with `above` they begin at the left, like the name. When two panels cannot fit side by side, `above` is true and the latest message fits above the name and its button. Give previews a line limit and open the full message on a press.
- On a card of the usual size `nest` stands in the foot of its picture, over its whole width: the one thing someone said about it, as the `Bubble` it is everywhere, with the name under the picture.

```svelte
<Card shape="wide" caption name={show.name} line="Episode 4" art={show.still} onclick={open}>{#snippet nest()}<Bubble {line} onclick={read} />{/snippet}</Card>
```
