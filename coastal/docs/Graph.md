# Graph

<!-- options: written by `bun run docs`, from the piece itself -->

A number about something, drawn out of its own picture. One large thing is said about all of it, with one line under that. What is pointed at, pressed, or reached with the arrow keys says what it is in the same two lines, so nothing in the drawing needs a label of its own.

| Option | Takes | Default | |
| --- | --- | --- | --- |
| `name` | `string` | required | What it is about, for a screen reader. |
| `form` | `Form` | required | What it says and what it is drawn as, with a part for everything that can be pointed at. The forms are under Use. |
| `foot` | `Snippet` |  | What it can be set to, under it, like a `Segmented`. |

<!-- /options -->

# Graph

## Use

A number that says something about one title, drawn out of the picture of that title. Only for something someone would tell a friend. A plain fact is a [FactTile](FactTile.md), and time over days is a [Bars](Bars.md).

It stands in a [Section](Section.md) that is `whole`. The drawing goes on to both edges of the page.

```svelte
<Section title="Stats" list="whole">
  <Graph name="Songs you really play" form={{ as: 'names', says: { big: 'Slow Harbour', line: 'One play in five is this song' }, art, parts: songs.map(({ name, plays }) => ({ big: `${plays} plays`, line: name, name, much: plays / most })) }} />
</Section>
```

- `says` is about all of it. Say what it means, not what it is: “Mira is 7 ahead”, not “Progress of friends”. Every part says its own two lines in the same place.
- The drawing has no legend, no axis and hardly a label. If it needs one, it is the wrong form.
- `foot` is for one choice that changes what is drawn, like how many an evening. Another number is another `Graph`, never a setting.
- Leave out a form that has too little to show. One dot is not a picture.
- Another form comes in as if it were new. The same form with other numbers moves to them.

## Forms

`form.as` says which. All of them take `says` and `parts`, and every part has a `big` and a `line` of its own. What else each needs is in `graphs/forms.ts`.

| `as` | What it is | For |
| --- | --- | --- |
| `years` | Something short about each, cut out of its picture | When someone saw it. Up to about 8 |
| `made` | One thing said as large as the page, made of many pictures | All the time together |
| `within` | A part in the corner of the whole it is of, by its area. The whole is the first part | One show within all the hours you watched |
| `wall` | Pictures as large as their numbers | The stars for every episode |
| `nights` | What is left, laid over the days to come | When someone is done |
| `road` | A calm way that scrolls sideways, with everyone on it | Where friends are in a long show |
| `record` | Rings, as wide as they are long and as bright as they are often played | An album |
| `names` | Names as large as their numbers | Songs |
| `wave` | Loud where there is much | Songs in their order |
| `dots` | A picture made one dot at a time | Plays that add up |
| `flows` | Bands to other pictures | What comes after it |
| `block` | A line for every page | How far someone is in a book |
| `filled` | Covers filled up, with everyone on them | A series of books |
| `card` | A line for every time, from when to when | When it was seen or read, and the stars |
| `panels` | A page of a comic, each panel as wide as its number | Time for every issue |
| `printed` | Covers on their way from dots to print | How far someone is in an issue. Up to 5 |
| `gates` | One gate behind the other | How far it still is to the end of a game |
| `scores` | Who has the most, as large as the page | Up to about 6 people |
| `marks` | A pile with everyone’s bookmark in it | Where friends are in a run of comics |
| `ridge` | A mountain with everyone on it | How far friends got in a game |

A new form is a file in `graphs/`, a line in `graphs/forms.ts` with what it takes, one in `Graph`, one in this table and one in its example.

## Pointing and the keyboard

A pointer over a part, a press on it, or the left and right arrow while the drawing has the focus: what it says changes to that part, and the others step back. Escape goes back to all of it. A screen reader hears what `says` first, and each part the arrows come to.
