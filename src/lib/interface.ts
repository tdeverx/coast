/** Which shell answers an address. The new interface lives beside the classic one until it replaces it. */
export const INTERFACE_COOKIE = 'coast_ui';
/**
 * Which way in this browser gets. Whoever is signed in decides over the shell, and nobody is yet, so this is a cookie of
 * its own: it stays when someone logs out, and when someone else in the home uses the classic interface.
 */
export const ARRIVAL_COOKIE = 'coast_door';
/** Where an invite from the new interface leads. It turns the browser to the new way in, and goes on to `/invite`. */
export const INVITE_DOOR = '/next/invite';
/** The same for the link that turns a profile in a home into an account. */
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

const says = (cookies: string | null | undefined, name: string) => !!cookies && cookies.split(';').some(cookie => cookie.trim() === `${name}=next`);
/** A hint only: the server checks the account on every request and corrects the cookie. */
export const hintsNext = (cookies: string | null | undefined) => says(cookies, INTERFACE_COOKIE);
export const hintsArrival = (cookies: string | null | undefined) => says(cookies, ARRIVAL_COOKIE);

/** Where the way back lands: the page someone came from when it is one of Coast's own, otherwise the start. */
export function landing(to: string | null | undefined) {
  return to && /^\/(?![\/\\])[^\s\\]*$/.test(to) && nextPath(to.split(/[?#]/)[0]) ? to : '/';
}
