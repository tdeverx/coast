# Both

<!-- options: written by `bun run docs`, from the piece itself -->

What you and whoever you pick would all watch. Press a friend and they stand with you, several people as one, and the picture beside you is what is on all of your lists.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `you` | `Face` | required |  |
| `people` | `Face[]` | required | Whoever could watch along, with how they are. Five fit in a line. |
| `picked` | `string[]` | `$bindable([])` | The names of those who stand with you. |
| `thing` | `{ name: string; art: string }` |  | What all of you have on your lists. Without it there is nothing you share. |
| `onpress` | `() => void` |  | That one was pressed. |

<!-- /options -->

## Use

For the question what to put on with these people. It grew out of the faces in For You and how they say that someone is there. It is optional, so it comes from `coastal/charts`.

```svelte
<Widget bare name="Both" says={thing?.name ?? 'Nothing yet'} note={line}><Both {you} {people} bind:picked {thing} onpress={ask} /></Widget>
```

- Press a face and it comes to stand with you. Those who do not are under the shade.
- You say what all of them share as `thing`. Its picture is the one thing to press for going on, like asking them along.
