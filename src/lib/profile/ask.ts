/** One question for each who asks, so asking again never makes a second. */
export const askKey = (asker: string) => `profile-ask:${asker}`;
/** by hand: how long it takes before someone can ask once more */
export const askedAgo = '30 days';
