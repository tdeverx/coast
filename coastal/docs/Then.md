# Then

<!-- options: written by `bun run docs`, from the piece itself -->

What someone watched, from lately to long ago, going out of focus as it gets older. Press one further back and it comes to the front, into focus, and the others move round behind it.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `things` | `Past[]` | required | The latest first. |
| `at` | `number` | `$bindable(0)` | Which one stands in front, counted from 0. |
| `onpress` | `(at: number) => void` |  | The one in front was pressed. |

<!-- /options -->

## Use

For looking back. It grew out of the blur that things in For You run out into. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget bare name="Looking back" says={things[at].when} note={things[at].name}><Then {things} bind:at {onpress} /></Widget>
```

- The one in front is sharp. Press the one behind it and that comes to the front, and the others move round.
- A press on the one in front is `onpress`.
- The blur costs something only while a picture moves in it.
