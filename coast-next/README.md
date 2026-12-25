# The new front end

Built on [Coastal](../coastal/README.md) and nothing else. Not connected to the live app. All titles are made up.

- `for-you/`: the core structure of For You, with everything the kit has in its place: the players, the page of a title, and the weather. `title/play.ts` says what starts when someone plays something.
- `for-you/review/`: a panel for trying it, which switches layers on and off and lists every value. Not part of the page.
- `hero/`: the hero in every case it has to carry: long names, no logo, no picture, a trailer. `clip.py` makes the clip that stands in for trailers. Its `vite.config.mjs` says how to run it.
- `notes/`: the pill, Caption, and all 69 kinds of notes as rows, on a page of their own. `told.md` lists every toast and notification Coast has today beside its note. Its `vite.config.mjs` says how to run it.
- `people/`: the People tab of the server settings: groups, one person, admins, what people ask for, and Coast as someone else has it. `access.ts` is everything someone can be allowed, and the one order that decides it. Nothing is hooked up. Its `vite.config.mjs` says how to run it.
- `chat/`: the chat of a party over a film, with friends who answer. `PartyChat.svelte` is what every page takes, and it is there for as long as you are in a party. `talk.svelte.ts` is who says what, and the only thing to replace with real messages. Its `vite.config.mjs` says how to run it.
- `card/`: the card in every kind, and how each looks. `Making.svelte` is where that is set up: the card in the middle and its shape, name and badges in the sidebar, from the settings under Look on any page that sets `hub.makes`. `badges.ts` is what Coast has a badge for, `Title.svelte` a title as any page shows it. `TitleMenu.svelte` is everything you can do with one, `TitleAsk.svelte` what it asks first, and `yours.svelte.ts` keeps what you did. `?fps` counts frames. Its `vite.config.mjs` says how to run it.
- `title/`: the page of a film or a series, in every case it has to carry. The top is the only place that tells you something, and what you choose under it comes up there. `TitlePage.svelte` is the page, `pages.ts` what it has to know, `library.ts` the cases. `?clean` leaves the choice of cases out. Its `vite.config.mjs` says how to run it.
- `hub/`: the top of the hub, with who you are, switching, the bell that breaks off from the pill, and settings in the corner of the foot. Its `vite.config.mjs` says how to run it.
- `friends/`: your friends in the hub, under those first rows. `who.ts` is who they are and what each is on, `friends.svelte.ts` puts them in order and says what can be done, `One.svelte` is the page of one and `Everyone.svelte` the page of all. The search reads the same list.
- `hub-rows/`: the first rows under the hub's header: party, requests, and the way Backstage. Its `vite.config.mjs` says how to run it.
- `dialog/`: the dialog in every case Coast has for it, each behind its own button. Its `vite.config.mjs` says how to run it.
- `pieces/`: the button, the segments and the cells in every state, beside the hub that uses them. Its `vite.config.mjs` says how to run it.
- `player/`: the small player, which opens out from behind the pill and keeps it in its corner. Its `vite.config.mjs` says how to run it.
- `full-player/`: the player on the whole screen, for a film, a series, music and a party someone else runs. What plays is in `player/playback.svelte.ts`, and `player/Whole.svelte` is the player with its menus. Its `vite.config.mjs` says how to run it.
- `progress/`: everything you are in the middle of, in one row with segments, as on For You and as on a profile, where finished and dropped are there too. `views.ts` says what belongs in which part. Its `vite.config.mjs` says how to run it.
- `settings/`: every setting of Coast. Your own stand in the hub behind its settings button (`yours/`), a few at hand and the rest one press away. Running the server is Backstage, a page with a tab for each area the owner opens to an admin (`server/`), and the People and Automations pages are two of them. What waits for an admin is in `server/waits.ts`: the sidebar, Backstage in it and the full pages all show those same notes. `yours.ts`, `server.ts`, `services.ts` and `jellyfin.ts` say what there is, and `list.svelte.ts` puts them together for everything that shows a setting, the search too. `keeps` says which preference of Coast each one is, and the test beside it fails when Coast has one that is nowhere here. What stands in the hub knows nothing of the hub, so it can stand on a page as well. Nothing is hooked up. Its `vite.config.mjs` says how to run it.
- `activity/`: the hub open on Activity, with a button that makes things happen. Its `vite.config.mjs` says how to run it.
- `automations/`: the Automations tab of the server settings, with a canvas to change one or make your own, and what a member sees of it. `blocks.ts` is every block there is, `steps.ts` what can be done with them, so what comes with Coast is made of the same blocks as someone's own. Every block says what it touches (`scope`), which decides who may use it, and `share.ts` is how bandwidth is shared. The switch top left shows it as the owner, an admin or a member. Nothing runs behind it. Its `vite.config.mjs` says how to run it.
- `stats/`: the widgets beside the sidebar, Stats and Calendar. All of them read the same made-up year (`days.ts`) and share the day they are turned to (`stats.svelte.ts`). `Chart.svelte` is every widget, `Detail.svelte` what stands in the sidebar for it. Its `vite.config.mjs` says how to run it.
- `states/`: For You while it loads, while there is nothing in it and when something is wrong, one part at a time. An address like `#rows-empty` starts there. Its `vite.config.mjs` says how to run it.
- `space/`: every way a line can start and end, together. `m` draws every distance. `compare.html` flips between two builds of it. Its `vite.config.mjs` says how to run it.
- `weather/`: rain and snow over For You. The sidebar's own settings switch it on and off and set how strong it is, and a panel picks rain or snow. `?speed` times it. Its `vite.config.mjs` says how to run it.
- `shimmer/`: the shimmer in every place it is for, on its own page. Its `vite.config.mjs` says how to run it.

    bun run --bun vite --config coast-next/vite.config.mjs          # try it, port 4370
    bun run --bun vite build --config coast-next/vite.config.mjs    # static copy in coast-next/.preview

Pages only arrange pieces. `cd coastal && bun run check` fails on any styling here.
