# Words

<!-- options: written by `bun run docs`, from the piece itself -->

What is being said in a film, as subtitles. Someone picks how large it is, its font and colour, and what it stands on.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `size` | `number` | `wording.start` | In percent of what they are by themselves. |
| `face` | `keyof typeof faces` | `'coast'` | One of the fonts in `tokens/words.ts`. |
| `tint` | `Tint` | `'light'` | The colour of the words. `light` is the ink. |
| `on` | `'none' \| 'shadow' \| 'dark' \| 'clear' \| 'glass'` | `'none'` | What they stand on: nothing, a shadow round the letters, a dark the picture comes through, or one of the materials. |
| `children` | `Snippet` | required |  |

<!-- /options -->

## Use

For what is being said in a film. `FullPlayer` has it, so give that its `look`. By itself it is for showing someone what they picked.

```svelte
<Words size={120} tint="amber" on="shadow">Then someone is.</Words>
```

- A line break in it stays one, as in the subtitles themselves.
- `clear` and `glass` follow the theme, plain materials too. Over a film such a piece is drawn again with every picture for as long as the words are there. `shadow` and `dark` cost nothing.
- `light` turns dark by itself on a light material. The other colours stay what someone picked.
- How large and which colour is up to who is watching, so keep it with them, and apart from a theme.
- It can only be used on subtitles that come as text. What a server draws into the picture stays as it is.
