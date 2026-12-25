# Heaps

<!-- options: written by `bun run docs`, from the piece itself -->

One cover for every thing, dropped on the pile it belongs to. The piles are real ones: each cover lies on the one before, and the higher the pile, the more there are.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `Heaped[]` | required |  |
| `piles` | `number` | required | How many piles there are. |
| `on` | `number` |  | The chosen pile. The others step back. |
| `names` | `string[]` |  | What each is called, along the foot. |

<!-- /options -->


## Use

How things are spread: ratings, years, kinds. Every cover is one, so nothing has to be counted. It is optional, so it comes from `coastal/charts`.

```svelte
<Heaps things={rated} piles={10} on={pile} names={stars} />
```

- The covers are as big as the room allows. They fall into place once, when it comes into sight.
