# Card

<!-- options: written by `bun run docs`, from the piece itself -->

The one card for a title, whatever it is. The shape sets the width, and each corner can hold a badge. Under a pointer or the keyboard it lifts, and what you can do with it comes up.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | Always said by a screen reader. Shown under the picture with `caption`, or in place of a picture that is missing. |
| `art` | `string` |  |  |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person. |
| `caption` | `boolean \| 'inside'` | `false` | The name under the picture, for a picture that does not say it itself, or `inside` it, in its foot. |
| `line` | `string` |  | One line under the name, like which episode. Only with `caption`. |
| `badges` | `CardBadge[]` | `[]` | Everything there is to say about it now. See `elements/card.ts`. |
| `corners` | `Corners` | `{}` | Which of those stand where. This is what a person sets, once for all cards of a kind. |
| `action` | `{ icon: IconName; label: string; onclick: () => void }` |  | The one thing to do with it right here, in the middle. A finger finds it in the menu. |
| `menu` | `Snippet` |  | `Cell`s, behind a button in the corner, a right click or a long press. |
| `place` | `'page' \| 'side' \| 'search'` | `'page'` | On a page or in a row of cards, in a line of the side, or in what a search found. It keeps its shape and what it knows. |
| `kind` | `string` |  | What it is, like Film. A search finds all sorts, so there it says so. |
| `picked` | `boolean` |  | Whether it is one of those picked. Leave it out while nothing is being picked. |
| `aside` | `boolean` |  | Another one beside it is pointed at. Cards in a `Section` know that by themselves. |
| `as` | `'near' \| 'held'` |  | Looks as if it is pointed at or held down, for a page that shows how that looks. |
| `changes` | `WordsBy` |  | How the words of a badge give way to others. Without it they go out of focus. See `Words`. |
| `href` | `string` |  |  |
| `onclick` | `(event: MouseEvent) => void` |  |  |
| `onpoint` | `(is: boolean) => void` |  | The pointer or the keyboard comes to it, or leaves. It is still there while a menu of the card is open. |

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
- While a menu of it is open, from its button, a badge or a right click, the card stays as it was: lifted, with its glass and its buttons.
- `caption` is for a picture that does not say its own name, like a still or an album. A poster does.

### In a row, in a list and picked

- How it answers and says it is picked is the same on every shape, see [Look](Look.md). While one is pointed at, the others of its [Section](Section.md) step back by themselves. Where cards stand in something else, the page sets `aside` on those, and `onpoint` says which one it is.
- `place` makes it a line, for the side or for what a search found. It keeps its shape and its badges, there without glass. In a search it says its `kind`.
- A list is split by type: one group for each, so all pictures in it have one shape and the names line up. In the side each group is its own [Cells](Cells.md) with a title, in a search they share one glass with the same title over each.
- `picked` is only there while someone picks several. A badge with `sign` has a [Sign](Sign.md) for an icon, like a pie that fills.
- `caption="inside"` stands the name in the foot of the picture, on every shape. Leave the corners there free: the badges go on top.

### Badges

A badge says something that is different for this person, or now: their rating, how much is left, who else saw it. What is always true, like the year, is no badge. Leave one out when there is nothing to say, instead of saying so.

```svelte
<Card {name} {art}
  badges={[{ id: 'left', label: '38 min left' }, { id: 'rating', label: '4.5', icon: 'star', on: true }, { id: 'friends', label: 'June and Sol', faces }]}
  corners={{ 'top-left': ['left'], 'bottom-left': ['rating', 'match'], 'bottom-right': ['friends'] }} />
```

- `badges` is everything there is to say about this title. `corners` is what a person chose, one for all cards of a kind. A corner shows the first in its list that has something to say.
- `moved(corners, 'top-left', ids)` gives a corner its badges and takes them out of the others, for a page where someone sets this. One [Picker](Picker.md) for each corner does it.
- `bare: 'tight'` lets a badge drop its words when two beside each other do not fit, like on a small poster. Only for an icon that says enough without them.
- A badge with a `menu` answers like every button: it lifts under a pointer, gives when it is held down, and opens what is behind it, like the stars behind a rating. A finger has no pointing, so a tap opens the same. One with nothing behind it only says something, stays still, and what is under it is pressed.
- The badge at the top right makes room when the menu button comes up.
- A circle has no corners, so it has two places: one in the middle on top, one in the middle of its foot. The lists of left and right become one there, left first (`poles`), so the same `corners` work for every shape. When the menu button comes up, the badge on top moves over and the two stand in the middle together.
- `changes` picks how the words of a badge give way to others, like 38 min to 37 min. See [Words](Words.md).
- Badges only exist on and near the screen, because glass costs for as long as it is there.
