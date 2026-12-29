# Sentence

<!-- options: written by `bun run docs`, from the piece itself -->

One sentence, with the names in it as faces and pictures, and what can be done about it. The one that is read has all of the ink. In the others the words step back, and the names, which is what is pressed, less so. Once it says something else, that takes its place and what is under it closes up.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `told` | `Told` | required |  |
| `read` | `boolean` | `true` | It is the one that is read right now. |

<!-- /options -->

## Use

For something that is told and not listed, like in a [Greeting](Greeting.md). A list is a [Rows](Rows.md): it is quicker to look through.

```svelte
<Sentence told={{ id: 'seat', words: [{ name: 'Joss', art: face, someone: true }, ' saved you a seat for ', { name: 'Night Ferry', art }, '.'], actions: [{ text: 'Join', tone: 'success', run: join }] }} />
```

Write it as someone would say it, with its full stop. One or two things to do about it at most, the likely one with `tone: 'success'`. Hand over other words with the same `id` and they take its place, the way an answer does.
