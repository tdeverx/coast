# Cutout

<!-- options: written by `bun run docs`, from the piece itself -->

A number or a few words as a window: the picture shows through the letters. A number is as high as the piece it stands in says, words are as high as a large title.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `art` | `string` |  | What shows through. Without it the letters are ink. |
| `as` | `'words' \| 'number'` | `'words'` | Words stand in a title. A number is cut off right round its digits, so it can stand on the same foot as a card. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at. |

<!-- /options -->

## Use

A concept, not approved. A few words in the title of a [Section](Section.md), or the number of a [Rank](Rank.md), with a picture showing through.

```svelte
<Cutout text="Pink skies" art={saltglass.wide} />
<Cutout as="number" text="1" art={saltglass.wide} />
```

- Take a picture with some light in it. A little ink lies over it, but letters out of a night sky stay hard to read.
- One in words on a page, not more. It is heard as its text.
- A number is as high as what it stands in, so give that a height.
