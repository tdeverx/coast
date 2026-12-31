# Cutout

<!-- options: written by `bun run docs`, from the piece itself -->

A number or a few words as a window: the picture shows through the letters. A number is as high as the piece it stands in says, words are as high as a large title. Words can lead to what they name.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `text` | `string` | required |  |
| `art` | `string` |  | What shows through. Without it the letters are ink. Another one comes up in the place of the one before, once it has loaded. |
| `as` | `'words' \| 'number'` | `'words'` | Words stand in a title. A number is cut off right round its digits, so it can stand on the same foot as a card. |
| `large` | `boolean` | `false` | Words as large as the name in a `Hero`, for what heads a part of a page. |
| `aside` | `boolean` | `false` | Another one beside it is pointed at. |
| `href` | `string` |  | Goes there: a real link. |
| `onclick` | `(event: MouseEvent) => void` |  | Opens what the words name. Pointed at, more ink comes over the picture. |

<!-- /options -->

## Use

A few words in the title of a [Section](Section.md), or the number of a [Rank](Rank.md), with a picture showing through.

```svelte
<Cutout text="Pink skies" art={saltglass.wide} />
<Cutout text={ferry.name} art={ferry.wide} onclick={() => open(ferry)} />
<Cutout as="number" text="1" art={saltglass.wide} />
```

- Take a picture with some light in it. A dark one is made lighter, but it stays quieter than the words round it.
- With `onclick` or `href` the words lead to what they name. That is how a title of a row names another title: cut out of the artwork of that title, and a press opens it. So words that are cut out always lead somewhere, and the plain words round them never do. Never cut out a whole sentence: in “Fantasy movies to play now” only “Fantasy” is a `Cutout`, and the rest is `Text`.
- Hand it another `art` and that comes up in the letters, in place of the one before, once it has loaded.
- Each word is cut out by itself, so a long name goes on to the next line, also right after the plain words before it. One picture goes on through all of them, and they are one thing to press and to hear.
- Words in the size of a title beside it stand on the same line. It is heard as its text.
- A number is as high as what it stands in, so give that a height. One too wide for it gets smaller and keeps its foot.
- A row of numbers or words is measured together, then checked again when the font is ready.
- `large` heads a part of a page, like a month in a calendar. In the title of a row they are never large.
