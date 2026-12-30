// What Coast says wherever something is not there, and the weather it stands in. One look and one wording for each, so nobody has to
// work out whether two of them mean the same. `Lost` says it as a whole page, `Trouble` where the thing would stand, `Again` as a line.

export const unanswered = 'Coast did not answer.';
/** What did not come, why it may not be there, and what someone may not see. `trying` while it is asked for again. */
export const weathers = { failed: 'overcast', trying: 'search', gone: 'fog', closed: 'fog' } as const;
/** "Your requests didn’t load" */
export const failedOf = (what = 'This') => `${what} didn’t load`;
/** "This request isn’t here" */
export const goneOf = (what: string) => `This ${what} isn’t here`;
