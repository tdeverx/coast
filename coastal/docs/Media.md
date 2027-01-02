# Media

<!-- options: written by `bun run docs`, from the piece itself -->

One picture. As a card it is the same height everywhere, and the shape sets the width. A title to open is a `Card`, which stands on this. A picture that does not load counts as none: the next one it was given is tried, and after the last the icon of what it is stands there, never the browser's broken picture. Without any, one that failed for the first time is asked for once more after a moment. One that takes a moment to load is there in a smaller size first, where whoever uses the kit says there is one. One of something that is still on its way can come into focus as that comes nearer, see `clear`.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `art` | `string \| string[]` |  | Its picture, or several to try in turn: the next one is only asked for when the one before did not load. |
| `name` | `string` | required | Without a picture, a circle shows its first letter. |
| `shape` | `'poster' \| 'wide' \| 'square' \| 'circle'` | `'poster'` | A circle is for a person, or for a picture that stands in for an icon. |
| `size` | `'card' \| 'control' \| 'fill'` | `'card'` | A card, as high as a control, to stand in a row, or as big as the piece it is in. |
| `across` | `boolean` | `false` | As wide as what it stands in, whatever its shape. Its height stays. |
| `large` | `boolean` | `false` | Its letter is as large as the name of a page, for the one face a screen is about. |
| `icon` | `IconName` |  | What it is, like a film or a book, drawn where no picture is or none loaded. In a circle only without a name, for someone nobody knows yet. |
| `says` | `string` |  | Words in its place where it has neither a picture nor an icon: a name, or its first letter. |
| `clear` | `number` |  | How near it is, from 0, only its colours, to 1, sharp. Leave it out for one that is there. |
| `logo` | `string` |  | A logo, whole and in the middle of it, for where someone picks one: they see it on what it will stand on. On a title's card it is `logo` of the `Card`. |

<!-- /options -->

## Use

A picture of something, on its own or as part of a piece. A title someone can open is a [Card](Card.md), which adds the badges, the menu and what happens under a pointer. A new kind of artwork is a new shape here and there.

```svelte
<Media shape="poster" art={title.art} name={title.name} />
```

A picture that is not in after a moment is there in a smaller size first, drawn soft, and gives way once it is in. The kit knows no smaller sizes of its own: say once which there are, the best first.

```ts
softer.of = (src) => [`${src}?size=card`, `${src}?size=tiny`];
```

That counts for every picture in the kit, the ones in a `Hero`, a `Stage` or a `Surface` too.

## To pick a logo from

`logo` lays one on the picture, whole and in the middle, so whoever picks one sees whether it can be read there. In a [Card](Card.md) it goes into `picture`.

```svelte
<Card shape="wide" {name} {badges}>{#snippet picture()}<Media shape="wide" art={background} {logo} {name} />{/snippet}</Card>
```

## In black and white

A picture of something that is not there can be in black and white. The app marks the picture, and says once whether the mark is seen:

```ts
import { grey, greyed } from 'coastal';

grey.on = settings.greyIfMissing;
const art = title.here ? title.art : greyed(title.art);
```

The mark is the end of its address, `#grey`, so it goes wherever the picture goes and the picture is still loaded once. That is why it counts for every picture in the kit and no piece has an option for it: a card, each poster of a `Deck`, a `Strip`, a `Wall` or a `World` by itself, a name cut out in a `Cutout`, a `Hero` and a `Stage`. What lies under glass is grey in the glass too. `unmarked` gives the address back without it, to read or change it. A trailer has its colours, since it can be watched.

Pointed at or reached by keyboard, a picture shows its colours: a `Card`, a `Deck`, a `World`, a `Rank` or a `Tile` does that by itself. They come and go with the glass, on refocus, and from where they are when someone turns round halfway. Something new that is pointed at uses `useColours` in `materials/colours.svelte.ts` for it. A part of the screen where it is otherwise stands in a [Greys](Greys.md).

A piece that draws its pictures in another way than with an `<img>` puts `data-grey` on what it draws them in, or asks `greysAt` in `materials/grey.ts` when it draws on a canvas. A switch that is thrown fades on `--motion`, also in what is drawn. The rule itself stands once, in `tokens/parts.css`.

## Small, and on its way

`size="control"` is the same picture small, in a row or a pill. A person is always a `circle`.

`clear` is for something that is still on its way: only its colours at first, and sharper with each step until it is there. It moves from one to the next by itself.

```svelte
<Media art={title.art} name={title.name} clear={0.6} />
```

In a [Card](Card.md) it goes into `picture`. With `across` the picture takes its width from its container. Its usual shape sets no minimum width on a narrow screen.
