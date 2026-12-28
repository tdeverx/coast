// The ways Backstage can be laid out, and what each is good and bad at. No looks in here.
export type Way = { n: number; name: string; line: string; good: string; bad: string };
export const ways: Way[] = [
  { n: 0, name: 'As it is today', line: 'Four tabs of settings. What waits for you, what happened and the requests are only in the sidebar.', good: 'Nothing is more than two steps away.', bad: 'Nothing says what matters now, and things that belong together are in different tabs.' },
  { n: 1, name: 'Front page', line: 'Made like For You: who is watching on top, then what needs you, then a row for each part. Press anything and it opens beside the page.', good: 'Backstage looks and moves like the rest of Coast.', bad: 'When nobody watches, the top has nothing to show. Try it with the switch below.' },
  { n: 2, name: 'Grid', line: 'The foot picks a part, the page is a grid of what is in it, and what you press opens beside it.', good: 'Works like the library, and you never lose your place.', bad: 'Six parts are a lot for a phone, so there only the chosen one says its name.' },
  { n: 3, name: 'One long page', line: 'Everything as lines, part under part. The foot says where you are and jumps.', good: 'You can read all of it in one go.', bad: 'The most like a settings page, with nothing to look at.' },
  { n: 4, name: 'The day', line: 'What happened, what is going on, and what runs next, side by side. What has no time stands under it.', good: 'Shows what the server did last night and does tonight.', bad: 'Settings come second, and every task needs a time you can trust.' },
  { n: 5, name: 'The map', line: 'One canvas with every part on it, like an automation. Press a line and it opens beside the canvas.', good: 'Everything in one view, on the canvas you already have.', bad: 'On a phone you move around a lot.' },
  { n: 6, name: 'Sidebar', line: 'No page at all. Backstage opens in the sidebar over whatever you were doing, like your own settings.', good: 'Quick, and the same as your settings.', bad: 'One narrow column for a lot, and a step in for everything.' },
];
