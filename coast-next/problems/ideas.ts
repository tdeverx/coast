// Every idea by its number, so one can be named. A number never goes to another idea.
export type Part = 'Telling' | 'Following' | 'Together' | 'Answering, for admins' | 'Our pick';
export type Idea = { n: number; name: string; part: Part; /** What the page of it is called in the sidebar. */ title: string; says: string };
export const ideas: Idea[] = [
  { n: 1, part: 'Telling', name: 'What did you notice?', title: 'What’s wrong?', says: 'No form. Open what it is about, press what you noticed, and it is sent.' },
  { n: 2, part: 'Telling', name: 'One sentence', title: 'What’s wrong?', says: 'The report is a sentence. Press a part of it to change that part.' },
  { n: 3, part: 'Telling', name: 'Catch the moment', title: 'What’s wrong?', says: 'Press the flag while you watch. The movie waits, and the report has the very moment in it.' },
  { n: 4, part: 'Following', name: 'A conversation', title: 'Winterkeep', says: 'A report is a chat with whoever fixes it. In Seerr the same words are its comments.' },
  { n: 5, part: 'Following', name: 'The way to fixed', title: 'Winterkeep', says: 'The same line of steps as a request: told, looked at, fixed, and right again.' },
  { n: 6, part: 'Following', name: 'You have the last word', title: 'Winterkeep', says: 'When an admin says it is fixed, you jump right to that moment and say if it is.' },
  { n: 7, part: 'Together', name: 'Me too', title: 'What’s wrong?', says: 'Somebody else told already? One press adds you, and everyone hears when it is fixed.' },
  { n: 8, part: 'Answering, for admins', name: 'One line per problem', title: 'Reports', says: 'However many people have it, a problem is one line, with everyone it bothers. The most people first.' },
  { n: 9, part: 'Answering, for admins', name: 'Fix it from here', title: 'Winterkeep', says: 'What Coast knows about that file stands beside what can be done about it, without leaving.' },
  { n: 10, part: 'Answering, for admins', name: 'Answer in one press', title: 'Winterkeep', says: 'The answers you give all the time, ready to send. Your own words still fit.' },
  { n: 11, part: 'Our pick', name: 'All of it together', title: 'What’s wrong?', says: '1, 3, 4, 5, 6, 7, 8 and 9 as one flow, from telling to fixed. The buttons below change who you are and what it is about.' },
];
export const parts = [...new Set(ideas.map(({ part }) => part))];
