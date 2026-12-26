/** Which shell answers an address. The new interface lives beside the classic one until it replaces it. */
export const INTERFACE_COOKIE = 'coast_ui';
/** The server answers this from the cookie alone, before it reads anything. */
export const INTERFACE_PROBE = '/api/v1/interface';
/** Signing in, setup, invitations, shared links and the way back have one form for everyone. */
const shared = /^\/(?:api|_app|login|logout|register|setup|invite|share|home-profiles|onboarding|connections|classic|ui-preview|next)(?:\/|$)/;

/** Where the new shell keeps the page for this address, if it takes the address at all. */
export function nextPath(pathname: string) {
  return shared.test(pathname) ? undefined : `/next${pathname === '/' ? '' : pathname}`;
}

/** A hint only: the server checks the account on every request and corrects the cookie. */
export function hintsNext(cookies: string | null | undefined) {
  return !!cookies && cookies.split(';').some(cookie => cookie.trim() === `${INTERFACE_COOKIE}=next`);
}

/** Where the way back lands: the page someone came from when it is one of Coast's own, otherwise the start. */
export function landing(to: string | null | undefined) {
  return to && /^\/(?![\/\\])[^\s\\]*$/.test(to) && nextPath(to.split(/[?#]/)[0]) ? to : '/';
}
