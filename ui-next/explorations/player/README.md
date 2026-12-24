# The player

One page to try the small and the full screen player in Coast's new frame: search top left, live pill top right, the
hub behind it. It sits on the shared demo (`../demo`). The live app is not touched and everything in it is made up.
There is no video or sound: the film is drawn from the artwork.

    EXPLORATION=player bun run --bun vite build --config ui-next/explorations/vite.config.mjs --assetsInlineLimit 10000000

The page is written to `ui-next/.preview`. `#bar`, `#pill` and `#behind` choose the take. `?full`, `?hub`, `?on=album`
and `?bare` (no review switch) start it somewhere else.

## Three takes on the small player (round two)
- **Bar.** Three pieces of glass in a row, the same as every other button. The middle one is a hub row: the film is set
  into it, steps out to fill the screen, and goes back.
- **Pill.** The whole pill is the player, with the film as its surface. The dynamic pill (`system/Living.svelte`, from the
  notifications concept) sits in its corner and keeps doing everything it does. At rest it shows only play or pause, and skip for
  music. Come near and it grows to show the name, the timeline and stop.
- **Behind.** The hub's idea along the bottom. No box: the page melts into the film, the controls sit straight on it, and
  a short pull brings up what follows as cells. A longer pull is the whole screen.

## The same in all three
- One set of controls in main's order, and one full screen. Pull down, Esc or the home button goes back; it keeps playing.
- The timeline is cut into the film's chapters, shows the moment under the pointer, and where friends got to.
- Music is the turntable: turn the record to move in the song, spin the wheel for another.
- Up next is a page in the hub, or the row of cells in Behind. In a party the host has the remote.
- Over a film only news from people gets through. Library news waits until you are back.

## Files
`player.svelte.ts` holds the state; `Stage` moves the one picture between its places (`slots.ts`); `picture.ts` draws the
stand-in film, which in Coast is the one `<video>`. `Deck`, `Time` and `Tray` are the controls, `Listen` the turntable,
`Pill`, `NowCell` and `Queue` the pill and the hub, `Drawer` the cells in Behind, `Controls` the review switch.
