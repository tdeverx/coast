# Days

<!-- options: written by `bun run docs`, from the piece itself -->

Days that fill the screen from edge to edge, seven beside each other, each a window on what is on. One week of them is as high as the screen, and a month shares that height. A day is pressed as a whole, and in a single week so is each thing on it. On a phone a single week stands on its side, a line for every day.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `label` | `string` | required | What a screen reader calls all of it, like the month. |
| `days` | `{ id: string; name: string; number: number; says: string; today?: boolean; aside?: boolean; on: On[] }[]` | required | Whole weeks of them, in order. `name` is its weekday, `says` how it is said in full. `aside`: it belongs to the month before or after, so it only says its number. `on` is what is on, the one that matters most first. |
| `onday` | `(id: string) => void` | required | A day is pressed. |
| `onopen` | `(id: string) => void` | required | One of the things in a single week is pressed. |

<!-- /options -->

## Use

Not approved yet, made for the calendar as the first thing on its page. The `hero` of a [Page](Page.md), under whatever floats over that page.

```svelte
<Page hero={calendar}>…</Page>

{#snippet calendar()}<Days label="January" {days} onday={(id) => show(id)} onopen={(id) => open(id)} />{/snippet}
```

- Hand it whole weeks. Seven days are a week, more are a month.
- What floats at the top and at the foot lies over its first and its last line, so those are higher by as much and no day is covered.
- In a month a day shows the first two things on it, on a phone one, and says how many more there are. In a week it shows four, on a phone two.
- Turning to another month is a [Swap](Swap.md) around it.
