/** Where Discord sends people back to. Its app there has to know this address, with the origin people open Coast at. */
export const discordCallback = '/connections/discord/callback';

/** What someone reads when Discord sends them back without linking. Discord only says that the app may not ask for this. */
export const notLinked = {
  no: 'You stopped at Discord.',
  app: 'Discord doesn’t let this server’s app show statuses yet. An admin can fill in Discord Social SDK, Getting Started, on the app’s page at Discord.',
  other: 'Discord didn’t link your account. Try again in a moment.',
};
export const notLinkedBy = (params: URLSearchParams): keyof typeof notLinked => ({ access_denied: 'no', invalid_scope: 'app' } as const)[params.get('error') ?? ''] ?? 'other';
