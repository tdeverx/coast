/**
 * The new interface answers every address, unless this cookie names the classic one. `once` is for the single page `/classic`
 * leads to: the server takes it away with that page, so the next one that loads is new again. `classic` stays, for whoever the
 * new interface has nothing for yet: accounts held to their libraries outside a home. A visitor who isn't signed in counts as one without it.
 */
export const INTERFACE_COOKIE = 'coast_ui';
export type Classic = 'once' | 'classic';
/** The same word on the page itself, for as long as it stays open. */
export const CLASSIC_MARK = 'data-ui';
/** The link that turns a profile in a home into an account. */
export const CLAIM = '/home-profiles/claim', CLAIM_DOOR = `/next${CLAIM}`;
/** The server answers this from the cookies alone, before it reads anything. `?door` asks about the way in. */
export const INTERFACE_PROBE = '/api/v1/interface';
/** Shared links, the way back and what an account opens from both have one form for everyone. */
const shared = /^\/(?:api|_app|login|logout|register|setup|invite|share|home-profiles|onboarding|connections|classic|ui-preview|offline|next)(?:\/|$)/;
/** The ways in that both interfaces have. */
const arrivals = /^\/(?:login|register|setup|invite|onboarding|home-profiles\/claim)$/;

/** Where the new shell keeps the page for this address, if it takes the address at all. */
export function nextPath(pathname: string) {
  return shared.test(pathname) ? undefined : `/next${pathname === '/' ? '' : pathname}`;
}
/** The same for a way in. */
export const arrivalPath = (pathname: string) => arrivals.test(pathname) ? `/next${pathname}` : undefined;

/** What the cookie says. The server checks the account on every request and corrects it. */
export const classicCookie = (cookies: string | null | undefined): Classic | undefined => {
  const said = cookies?.split(';').map(cookie => cookie.trim()).find(cookie => cookie.startsWith(`${INTERFACE_COOKIE}=`))?.slice(INTERFACE_COOKIE.length + 1);
  return said === 'once' || said === 'classic' ? said : undefined;
};
/** Whether the classic interface answers. The ways in are new for everyone, except on a page `/classic` led to. */
export const inClassic = (said: string | null | undefined, door: boolean) => said === 'once' || said === 'classic' && !door;

/** Where the way back lands: the page someone came from when it is one of Coast's own, otherwise the start. */
export function landing(to: string | null | undefined) {
  return to && /^\/(?![\/\\])[^\s\\]*$/.test(to) && nextPath(to.split(/[?#]/)[0]) ? to : '/';
}
