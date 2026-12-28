// Every idea by its number, so one can be named. A number never goes to another idea.
export type Part = 'Asking' | 'Following' | 'Your list' | 'Answering, for admins' | 'Your picks';
export type Idea = { n: number; name: string; part: Part; /** What the page of it is called in the sidebar. */ title: string; says: string; /** Works for a movie too, not only a show. */ both?: boolean; /** Has steps to go through. */ steps?: boolean };
export const ideas: Idea[] = [
  { n: 1, part: 'Asking', name: 'Seasons as posters', title: 'Winterkeep', both: true, says: 'Tap the seasons you want. What is there already, or on its way, says so on its poster.' },
  { n: 2, part: 'Asking', name: 'Ask first, change later', title: 'Your requests', both: true, says: 'One press and it is asked for. It lands on top of your list, where you can undo it or change it.' },
  { n: 3, part: 'Asking', name: 'Tear off a ticket', title: 'Winterkeep', both: true, says: 'A request is a ticket. Pull the stub down to send it. The tickets you have left this week lie behind it.' },
  { n: 4, part: 'Asking', name: 'How much of it', title: 'How much?', both: true, says: 'No form. Three answers that make sense for you, and a press on one sends it.' },
  { n: 5, part: 'Asking', name: 'One sentence', title: 'Winterkeep', both: true, says: 'The whole request is a sentence. Press a part of it to change that part.' },
  { n: 6, part: 'Following', name: 'Into focus', title: 'Winterkeep', steps: true, says: 'The poster starts as a blur and gets sharper with every step. Sharp means you can play it.' },
  { n: 7, part: 'Following', name: 'The way here', title: 'Winterkeep', steps: true, says: 'Every step on one line, with who did it and when, and what comes next.' },
  { n: 8, part: 'Following', name: 'In the pill', title: '', steps: true, says: 'The download is a ring in the pill at the top right. Once it is ready the pill says so, with Play.' },
  { n: 9, part: 'Your list', name: 'By what you can do', title: 'Your requests', says: 'What is ready is large and on top. Then what is on its way, what waits, and what was a no.' },
  { n: 10, part: 'Your list', name: 'A wall in focus', title: 'Your requests', says: 'Idea 6 for all of them at once. The sharper a poster is, the nearer it is.' },
  { n: 11, part: 'Your list', name: 'When it comes', title: 'Coming your way', says: 'Your requests by the day they should be here, also those that are not out yet.' },
  { n: 12, part: 'Your list', name: 'Ask together', title: 'Glasshouse Nine', says: 'Someone asked for it already? Join in instead of hitting a wall. Everyone hears when it is here.' },
  { n: 13, part: 'Answering, for admins', name: 'The same page, your answer', title: 'Winterkeep', says: 'You see what they saw, with their seasons picked. Change what you like, then say yes.' },
  { n: 14, part: 'Answering, for admins', name: 'One at a time', title: 'Requests', says: 'One large card with all you need to decide. Swipe right for yes, left for no.' },
  { n: 15, part: 'Answering, for admins', name: 'By person', title: 'Requests', says: 'Everything one person asked for, answered in one go. Tap a poster to leave it out.' },
  { n: 16, part: 'Answering, for admins', name: 'No, because', title: 'Say why', says: 'A no comes with a reason, and you see what they will get to read.' },
  { n: 17, part: 'Your picks', name: 'All of it together', title: 'How much?', says: 'Your ten picks as one flow, from asking to watching. The button below shows it as an admin.' },
];
export const parts = [...new Set(ideas.map(({ part }) => part))];
