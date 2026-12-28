# Week

<!-- options: written by `bun run docs`, from the piece itself -->

Seven days beside each other, each under its number, which is a window into what is on. Where there is no room for seven the days with something on stand below each other.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `month` | `string` |  | The month that begins here, said large above them. |
| `art` | `string` |  | What shows through its name. |
| `days` | `{ id: string; name: string; number: number; art?: string; free?: boolean }[]` | required | `name` is its weekday. A `free` one has nothing on and steps back. |
| `children` | `Snippet<[id: string]>` | required | What is on that day: wide `Card`s with their `caption`. They take the width there is. |

<!-- /options -->

## Use

Not approved by itself, made for the calendar. One item of a [Lazy](Lazy.md) that never ends, in a [Section](Section.md) with `list="whole"`.

```svelte
<Week month="January" {days}>{#snippet children(id)}{#each on(id) as one (one.id)}<Card shape="wide" name={one.name} art={one.wide} caption line="20:00" onclick={open} />{/each}{/snippet}</Week>
```

- Only the week a month begins in has a `month`.
- Next to a side, or on a phone, there is no room for seven. Then only the days with something on are there, so leave out a week without any.
