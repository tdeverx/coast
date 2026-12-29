# Quote

<!-- options: written by `bun run docs`, from the piece itself -->

What someone said about the title a page is about, with the words as the card. It has no artwork, because the page has that already. Words that go on past it run out into "more", so it shows there is more to read. With a `score` it is what everyone in one place thinks, as one large number.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `from` | `Face` | required | Who said it. For a service its own mark stands where a face would. |
| `words` | `string` |  | What they said. As much as fits, the rest is behind a press. |
| `score` | `string` |  | A number in place of the words. |
| `art` | `string` |  | What shows through the number, like the colours of the service it is from. Without it the number is ink. |
| `stars` | `number` |  | How many stars they gave, by halves. |
| `verdict` | `{ label: string; good: boolean }` |  | For a place without stars: whether they liked it, in its own words. |
| `over` | `string` |  | Over the words in place of stars, like the minute it was said at. |
| `line` | `string` |  | What belongs to who said it, at the end of that line. |
| `waits` | `boolean` | `false` | The words are not theirs but say why there are none, like before someone has finished it. |
| `href` | `string` |  | Leads to where it was written, outside this app. |
| `onclick` | `() => void` |  | Opens all of it. |

<!-- /options -->

## Use

For what people said about one title, on the page of that title. Stands in a row of a [Section](Section.md), the scores first, then what friends said, then what others did.

```svelte
<Quote from={{ name: 'Steam', art: mark }} score="94%" art={colours} line="12,408 reviews" href={address} />
<Quote from={ana} stars={4.5} words={review} onclick={open} />
```

- Anywhere else, where the title is not known yet, use a [Card](Card.md) with a `Bubble` nested in it.
- "more" stands at the end of the words only when some of them do not fit and a press shows the rest. A short one just answers when it is pointed at.
- Give it one of `stars`, `verdict` or `over`. A service without stars has a `verdict` in its own words, a comment has the minute it was said at.
- `waits` is for words someone may not read yet. Say why in `words`.
- Something from outside has the mark of its service as the `art` of `from`, so it is never taken for a friend.
- It is not glass: a long row of it would be one piece for each.
