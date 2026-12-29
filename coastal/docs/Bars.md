# Bars

<!-- options: written by `bun run docs`, from the piece itself -->

How much of something, each part in the picture of what it was. Standing, they are beside each other, each as high as its share of the most. Lying, they are in one line, each as wide as its share of all of it. They grow from nothing one after the other, once, when they first come.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `bars` | `Bar[]` | required |  |
| `label` | `string` | required | What a screen reader calls them together. |
| `lying` | `boolean` | `false` | In one line, for shares of one thing. |
| `onpoint` | `(id?: string) => void` |  | The pointer or the keyboard is on this one, or on none. To say what it is where there is room for words. |
| `onpick` | `(id: string) => void` |  | Leads to one of them. |

<!-- /options -->

## Use

In a [Widget](Widget.md), or `under` a row of [Rows](Rows.md). A picture says what each part was, so there are no colours to look up and no axis to read.

```svelte
<Bars label="Your week" bars={[{ id: 'monday', label: 'Monday, 1h 20m, mostly Saltglass', short: 'M', art, much: 0.6 }]} onpoint={(id) => (day = id)} />
```

Standing they are for the same thing at different times. `much` is a share of the most of them, so the highest always reaches the top. `lying` they are the parts of one thing, and their shares add up to 1.

There are no words in them but `short`. What `onpoint` says goes where there is room for words, like the number over them. `label` has all of it, for a screen reader.
