import { compressed } from '#lib/server/compression.js';
import { redirect, error, isRedirect, isHttpError } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { discordCallback } from '#lib/providers/discord/callback.js';
import { getFeatureConfig } from '#lib/server/features.js';
import {managedNextRoute, managedRoute} from '#lib/server/auth/managed-library.server.js';
import {onboardingPending} from '#lib/server/auth/onboarding.js';
import {isPublicReadPath} from '#lib/social/public.server.js';
import { context, diagnosticRequest, logDiagnostic, classifyFailure, diagnosticStore, diagnosticErrorCode } from '#lib/server/diagnostics/index.js';
import { requestDiagnostics, requestDiagnosticLevel } from '#lib/server/diagnostics/request.js';
import { sampleSlowDatabaseUse } from '#lib/server/diagnostics/runtime.js';
import { correlationId } from '#lib/diagnostics.js';
import { featureEnabled } from '#lib/experimental.js';
import { forgetKept, keepsArtwork, keptArtwork } from '#lib/media/kept-artwork.js';
import { arrivalPath, CLAIM, CLAIM_DOOR, CLASSIC_MARK, classicCookie, inClassic, INTERFACE_COOKIE, INTERFACE_PROBE, nextPath, type Classic } from '#lib/interface.js';
import { opensShare } from '#lib/sharing/policy.js';
import { experimentalPathFeature } from '#lib/server/experimental.js';

import {
  getConfig,
  refreshDiagnosticConfig,
  withRequestConfig,
  withoutRequestConfig
} from '#lib/server/config.js';

import { building, dev } from '$app/env';
import { authenticateSession, nameSession, setupState } from '#lib/server/auth/index.js';
import { SESSION_COOKIE, setSessionCookie } from '#lib/server/auth/cookies.js';
import { visitorOf } from '#lib/server/auth/visitor.server.js';
import { forgetGates, gateRound, keepGate, keptGate } from '#lib/server/auth/gate.server.js';
import { assertSameOrigin } from '#lib/server/security/csrf.js';
import { initializePlatform, platformStopping } from '#lib/server/startup.js';
import { registerProviderActions } from '#lib/providers/actions.server.js';

export const init: import('@sveltejs/kit/hooks').ServerInit = async () => {
  if (!building) await initializePlatform(registerProviderActions);
};

/** Pages for visitors are classic ones. Reading that from the session keeps browsers without cookies, and whoever previews a link, from going in circles. */
const classicOf = (event: Pick<RequestEvent, 'cookies' | 'request'>): Classic | undefined => classicCookie(event.request.headers.get('cookie')) ?? (event.cookies.get(SESSION_COOKIE) ? undefined : 'classic');

/** Presence, a party's beat and what the page observed: they write nothing the root asks about. */
const beats = /^\/api\/v1\/(?:session\/heartbeat|synced\/[^/]+\/heartbeat|analytics\/events)$/;

const applicationHandle: Handle = async ({ event, resolve }) => {
  if (building) return resolve(event);
  if (platformStopping()) return Response.json({status:'unavailable'}, {status:503, headers:{'Cache-Control':'no-store'}});
  await withoutRequestConfig(() => initializePlatform(registerProviderActions));
  // Public API handlers authenticate only scoped machine tokens, never browser cookies.
  if (event.url.pathname.startsWith('/api/public/v1/')) return resolve(event);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(event.request.method)) {
    try {
      assertSameOrigin(event.request);
    } catch {
      return Response.json(
        { error: 'This request could not be verified. Reload Coast and try again.' },
        { status: 403 }
      );
    }
  }
  event.locals.user = null;
  event.locals.expiresAt = null;
  event.locals.setup = false;
  event.locals.needsTmdb = false;
  if (event.url.pathname === '/api/v1/health') return resolve(event);
  // The development preview renders the signed-out screen even during setup.
  const loginPreview = event.route.id === '/(classic)/ui-preview/login';
  if (loginPreview && !dev) error(404, 'Not found');
  // A request that changes nothing may share the answer another one just got. One that changes something reads afresh.
  const token = event.cookies.get(SESSION_COOKIE), reads = ['GET', 'HEAD'].includes(event.request.method), round = gateRound(), asked = Date.now();
  const gate = reads && !loginPreview ? keptGate(token) : undefined;
  // A device that hears of something new while nobody holds it isn't being used, so that alone must not keep it signed in for ever.
  const session = loginPreview ? null : gate ? gate.session : await authenticateSession(token, event.url.pathname !== '/api/v1/notifications/push/told');
  if (session) {
    // What the owner lets admins get to goes with the admin for the request, so every check of it is the same one.
    if (session.user.role === 'admin' && !session.user.owner) session.user.areas = (await getConfig()).adminAreas;
    event.locals.user = session.user;
    event.locals.expiresAt = session.expiresAt;
    event.locals.linkedHomes = session.linkedHomes;
    event.locals.home = session.home ?? (session.sessionId ? {
      sessionId:session.sessionId,ownerId:session.user.id,profileId:null,choosing:false,ownerVerified:true,
    } : undefined);
    // Only a page someone opens names its browser. Its pictures and data ask at the same moment, and would each make up a name.
    if (session.unnamed && !gate && event.request.headers.get('sec-fetch-dest') === 'document') await nameSession(session, visitorOf(event));
    if (session.token) setSessionCookie(event.cookies, session.token, session.expiresAt, event.url);
  }
  // The server accepts bodies large enough for a profile image, which only signed-in people can send.
  if (!session && Number(event.request.headers.get('content-length')) > 512 * 1024)
    return Response.json({ error: 'This request is too large.' }, { status: 413 });
  // Someone else may sign in over whoever is here, whatever is still asked of that one.
  const signsIn = event.url.pathname === discordCallback || event.url.pathname === '/api/v1/sign-in' || event.url.pathname.startsWith('/api/v1/sign-in/');
  // The new way in asks who is watching on the page where people sign in.
  const classic = classicOf(event), door = classic !== 'once' && !(event.isDataRequest && event.route.id?.startsWith('/(classic)')), asksWho = door && event.url.pathname === '/login';
  // A link for an account of their own opens over whoever is here too: the profile it is for may be the one that is open.
  const claims = door && [CLAIM, CLAIM_DOOR].includes(event.url.pathname);
  const hint = { path: '/', httpOnly: false, sameSite: 'lax', secure: event.url.protocol === 'https:' } as const, lasting = { ...hint, maxAge: 60 * 60 * 24 * 400 };
  const homeRoute = event.url.pathname === '/home-profiles' || event.url.pathname === '/api/v1/home-profiles';
  const pickerImage = event.request.method === 'GET' && event.url.pathname.startsWith('/api/v1/profile/avatar/');
  if (event.locals.home?.choosing && !signsIn && !asksWho && !claims && !pickerImage && (!homeRoute || door && event.url.pathname === '/home-profiles' && event.request.method === 'GET' && !event.isDataRequest) && !['/logout','/setup'].includes(event.url.pathname)) {
    if (event.url.pathname.startsWith('/api/')) return Response.json({error:'Choose a profile first.'},{status:403});
    const next = homeRoute ? event.url.searchParams.get('next') : event.url.pathname + event.url.search;
    redirect(303,door ? '/login' + (next && next !== '/' ? '?' + new URLSearchParams({ next }) : '') : '/home-profiles');
  }
  if (event.locals.user?.access?.libraryOnly && event.url.pathname !== '/setup' && !signsIn && !asksWho && !claims && !homeRoute && !managedRoute(event.url.pathname,event.request.method)) {
    // More is open to a profile whose home uses the new interface. A page only as that interface has it: a browser that isn't on it yet is sent there below, and gets no data of the classic page.
    const {features,homeParts} = await getFeatureConfig(event.locals.user.id), more = managedNextRoute(event.url.pathname,event.request.method,homeParts);
    const open = !!more && features.newInterface &&
      (more === 'api' || !!event.route.id?.startsWith('/(next)') || event.request.method === 'GET' && !event.isDataRequest);
    if (!open) {
      if (event.url.pathname.startsWith('/api/')) return Response.json({error:'This route is unavailable to Library-only accounts.'},{status:403});
      redirect(303,'/library');
    }
  }
  if (opensShare(event.url.pathname) || event.url.pathname.startsWith('/share/') || event.url.pathname.startsWith('/api/share/')) {
    const response=await resolve(event);
    response.headers.set('Cache-Control','private, no-store');
    response.headers.set('Referrer-Policy','no-referrer');
    response.headers.set('X-Content-Type-Options','nosniff');
    response.headers.set('X-Frame-Options','DENY');
    response.headers.delete('link');
    return response;
  }
  const setup = loginPreview ? { needsAccount: false, needsTmdb: false } : gate?.setup ?? await setupState();
  event.locals.setup = setup.needsAccount;
  event.locals.needsTmdb = setup.needsTmdb;
  const config = gate?.config ?? await getFeatureConfig(event.locals.user?.id ?? null);
  const publicObservation = event.url.pathname === '/api/v1/analytics/events' && event.request.method === 'POST' && config.siteAccess === 'public-read-only';
  const isPublic = signsIn || publicObservation || loginPreview || ['/login', '/setup', '/register', '/invite', '/offline', CLAIM].includes(event.url.pathname) || ['GET', 'HEAD'].includes(event.request.method) && isPublicReadPath(event.url.pathname, config.siteAccess);
  if (!event.locals.user && !isPublic) {
    if (event.url.pathname.startsWith('/api/'))
      return Response.json({ error: 'Your session has expired. Sign in to continue.' }, { status: 401 });
    if (event.url.pathname === '/classic') event.cookies.set(INTERFACE_COOKIE, 'once', { ...hint, maxAge: 60 });
    // Whoever pressed Join the party somewhere else still gets there. Links from before the new way in had these addresses to itself. The code behind the # stays with the browser.
    redirect(303, event.locals.setup ? '/setup' : ['/next/invite', CLAIM_DOOR].includes(event.url.pathname) ? event.url.pathname.slice('/next'.length) : event.url.pathname === '/for-you' && event.url.searchParams.has('join') ? `/login?${new URLSearchParams({ next: event.url.pathname + event.url.search })}` : '/login');
  }

  if (event.locals.setup && !signsIn && event.url.pathname !== '/setup') redirect(303, '/setup');

  if (event.locals.needsTmdb && !signsIn && !['/setup','/login','/logout'].includes(event.url.pathname)) {
    if (event.url.pathname.startsWith('/api/')) return Response.json(
      {error:'A Coast administrator needs to connect TMDB to finish setup.',code:'tmdb_required'},
      {status:503,headers:{'Cache-Control':'private, no-store'}},
    );
    redirect(303,'/setup');
  }

  const onboardingImageRead = event.request.method === 'GET' && !!event.locals.user && ((/^\/api\/v1\/profile\/avatars(?:\/[0-9a-f-]{36})?$/).test(event.url.pathname) || event.url.pathname.startsWith(`/api/v1/profile/avatar/${event.locals.user.id}/`));

  const asksOnboarding = !!event.locals.user && !gate && !signsIn && !['/onboarding', '/logout', '/setup','/connections/trakt/callback'].includes(event.url.pathname) && !onboardingImageRead;
  if (asksOnboarding && await onboardingPending(event.locals.user!.id)) {
    if (event.url.pathname.startsWith('/api/')) return Response.json(
      {
        error: 'Finish account setup and your initial imports before continuing.',
        code: 'onboarding_required'
      },
      { status: 403 }
    );

    redirect(303, '/onboarding');
  }
  // Only an answer that passed every question above is kept, and only one that a request which changes nothing asked for.
  if (reads && session && asksOnboarding) keepGate(token, round, { session, setup, config }, asked);
  // The cookie only tells the router which shell to try. The account decides, on every request.
  const address = event.url.pathname + event.url.search;
  if (event.route.id?.startsWith('/(door)')) {
    if (!arrivalPath(event.url.pathname)) redirect(303, event.url.pathname.slice('/next'.length) + event.url.search);
  } else if (event.route.id?.startsWith('/(next)')) {
    if (!nextPath(event.url.pathname)) redirect(303, (event.url.pathname.slice('/next'.length) || '/') + event.url.search);
    if (!config.features.newInterface) {
      event.cookies.set(INTERFACE_COOKIE, 'classic', lasting);
      redirect(303, address);
    }
  // A page that is open in the classic interface reads its data as that page. Only one that loads afresh is sent on.
  } else if (config.features.newInterface && classic !== 'once' && event.request.method === 'GET' && !event.isDataRequest && nextPath(event.url.pathname)) {
    event.cookies.delete(INTERFACE_COOKIE, { ...hint, secure: false });
    redirect(303, address);
  }
  const experimentalFeature = experimentalPathFeature(event.url.pathname);

  if (experimentalFeature && !(/\/synced\/[^/]+\/(leave|decline)$/).test(event.url.pathname) && !featureEnabled(config, experimentalFeature)) {
    if (event.url.pathname.startsWith('/api/')) return Response.json(
      {
        error: 'Experimental features are disabled.',
        code: 'experimental_disabled'
      },
      {
        status: 404,
        headers: { 'cache-control': 'private, no-store' }
      }
    );
    event.setHeaders({ 'cache-control': 'private, no-store' });
    error(404, 'Experimental features are disabled.');
  }
  // What this request changes counts for the next one, whoever asks it. Forgetting before as well keeps a read that is
  // under way from keeping what it read before the change.
  // The beats a page sends every few seconds change nothing an answer holds, and would otherwise empty them for everyone.
  const changes = !reads && !beats.test(event.url.pathname);
  if (changes) forgetGates();
  const response = await resolve(event).finally(() => { if (changes) forgetGates(); });
  // Page preload hints also live in the HTML. Duplicating every shared UI chunk
  // in Link can overflow ordinary reverse-proxy response-header buffers.
  if (response.headers.get('content-type')?.startsWith('text/html')) {
    response.headers.delete('link');
    // This is the one page `/classic` led to. Loading it again brings the new interface back.
    if (classic === 'once') response.headers.append('Set-Cookie', `${INTERFACE_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`);
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'same-origin');
  // Only administrators may embed the isolated UI examples on this origin.
  response.headers.set(
    'X-Frame-Options',
    event.locals.user?.role === 'admin' && event.url.pathname === '/ui-preview/demo' ? 'SAMEORIGIN' : 'DENY'
  );
  // Artwork that names its version in its address may stay in the browser. Everything else is fetched every time.
  const keeps = keepsArtwork({ method: event.request.method, secure: event.url.protocol === 'https:', signedIn: !!event.locals.user, path: event.url.pathname, search: event.url.searchParams },
    { status: response.status, type: response.headers.get('content-type') });
  response.headers.set('Cache-Control', keeps ? keptArtwork : 'private, no-store');
  // Whoever signs out takes the pictures along, so the next person at this browser finds none.
  if (event.url.pathname === '/logout' && event.request.method === 'POST') response.headers.set('Clear-Site-Data', forgetKept);
  return response;
};

/** An installed Coast on an iPhone goes on under the clock. Only the new interface keeps room for it, so Classic is told nothing and gets a bar above it. */
const underClock = /\n[^\n]*apple-mobile-web-app-status-bar-style[^\n]*/, keepsRoom = /^\/\((?:next|door|away)\)/;

/** A classic page says so itself, because its cookie may be gone before the page is. */
const marked = (html: string, classic: Classic | undefined) => classic ? html.replace('<html ', `<html ${CLASSIC_MARK}="${classic}" `) : html;

export const handle: Handle = async ({ event, resolve }) => {
  if (building) return resolve(event);
  // The router asks this before every page. It reads nothing but the request.
  if (event.url.pathname === INTERFACE_PROBE) return new Response(inClassic(classicOf(event), event.url.searchParams.has('door')) ? 'classic' : 'next', { headers: { 'Cache-Control': 'private, no-store' } });
  if (platformStopping()) return Response.json({status:'unavailable'}, {status:503, headers:{'Cache-Control':'no-store'}});
  const id = correlationId(event.request.headers.get('x-coast-correlation-id'));
  const requestId = crypto.randomUUID();
  return withRequestConfig(() => context.run(id, () => diagnosticRequest.run(requestId, async () => {
    const started = performance.now();
    // Readiness must not first block on a separate, unbounded settings query.
    if (event.url.pathname !== '/api/v1/health') await refreshDiagnosticConfig();
    const self = event.url.pathname.startsWith('/api/v1/diagnostics');
    const fields = { ...requestDiagnostics(event.url), method: event.request.method };
    const complete = (status: number) => {
      if (self) return;
      const durationMs = performance.now() - started;
      void logDiagnostic(requestDiagnosticLevel(status, durationMs, fields.requestAction), 'request.complete',
        { ...fields, status, durationMs });
      if(durationMs>=4000&&status<500&&['library','progress','requests','media','discovery','collection'].includes(fields.operation))
        void sampleSlowDatabaseUse({...fields,durationMs});
    };
    if (!self)
      void logDiagnostic('debug', 'request.start', fields);
    try {
      const response = await applicationHandle({ event, resolve: (at) => resolve(at, { transformPageChunk: ({ html }) => keepsRoom.test(at.route.id ?? '') ? html : marked(html.replace(underClock, ''), classicOf(at)) }) });
      response.headers.set('x-coast-correlation-id', id);
      response.headers.set('x-coast-request-id', requestId);
      response.headers.set('x-coast-diagnostic-level', diagnosticStore.level);
      // Ingestion and level polling must not log their own traffic.
      complete(response.status);
      return compressed(event.request, response);
    } catch (error) {
      if (isRedirect(error) || isHttpError(error)) {
        complete(error.status);
      } else if (!self) {
        const failure = classifyFailure(error);
        void logDiagnostic(failure === 'aborted' ? 'debug' : 'error', 'request.failed',
          { ...fields, failure, errorCode: diagnosticErrorCode(error), durationMs: performance.now() - started });
      }
      throw error;
    }
  })));
};
export const handleError: import('@sveltejs/kit/hooks').HandleServerError = ({ kind, error }) => {
  // Kit 3 also reports safe application/framework/validation errors here.
  if (kind !== 'unknown') return;
  void logDiagnostic('error', 'application.failed', { failure: classifyFailure(error) });
  return { message: 'The application could not complete this request.' };
};
