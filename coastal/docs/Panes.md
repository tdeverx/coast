# Panes

<!-- options: written by `bun run docs`, from the piece itself -->

The whole screen shared out between a few people, each a slice of the picture of their own page. The one pointed at gets more room. Picked, it takes all of it, so what someone chose is already the page they come to. On a phone they lie on top of each other.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `people` | `(Person & { art: string })[]` | required | In an order that never changes. `art` is the picture of their page. |
| `label` | `string` | required | What a screen reader calls them together. |
| `picked` | `string` |  | The id of the one that has the whole screen. |
| `onpick` | `(id: string) => void` | required |  |
| `children` | `Snippet` |  | Under the name of the one that is picked, like a PIN. |

<!-- /options -->



## Use

On a `Stage`, for picking a person whose page has a picture.

```svelte
<Panes {people} label="Profiles" picked={asked} onpick={pick}><Pin label="PIN" onfull={check} /></Panes>
```

It never changes who is in use, it says who was picked. Hand back that id as `picked` and they take the whole screen, on push. Give everyone the picture their page starts with, and when the stage closes that page is already there. What stands in it comes up under the name, like a `Pin`.

Each picture is as large as the screen, and a slice shows the middle of it. Two to six people is what a screen has room for.
