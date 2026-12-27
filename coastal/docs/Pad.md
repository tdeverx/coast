# Pad

<!-- options: written by `bun run docs`, from the piece itself -->

One title a day, on a pad with a page for each. Torn off, the page falls and the next day lies under it. It answers like a `Card`, and the rest of its row steps back.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `pages` | `Page[]` | required | One for each day, in order. |
| `at` | `number` | `$bindable(0)` | Which page is on top, counted from 0. |
| `today` | `number` |  | Which page is today's. Pages before it come off by themselves, one after another, once someone sees it, so days away catch up without a word. |
| `onclick` | `(page: Page) => void` |  | Opens what is on the page. |
| `ontear` | `(page: Page) => void` |  | Hears which page has come off. |

<!-- /options -->

## Use

A concept, not approved. One pick for every day. It stands in a [Section](Section.md) with what was torn off after it.

```svelte
<Section title="One for every day"><Pad {pages} bind:at={day} onclick={open} />{#each pages.slice(0, day) as page}<Card … />{/each}</Section>
```

- A press opens what is on the page. The arrow in its corner tears it off.
- After days away give it the page they last saw as `at` and today's as `today`. The pages between come off by themselves and join the row. Don't count or mention them.
- `at` is the page on top. The last one has nothing under it, so it stays.
