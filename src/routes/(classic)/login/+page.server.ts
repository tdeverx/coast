import * as v from 'valibot';
import { authArtwork } from '#lib/auth/artwork.server.js';
import { secondSteps, type SecondStep } from '#lib/auth/sign-in.js';
import type { PageServerLoad, Actions } from './$types';
import { fail, redirect } from '@sveltejs/kit';
import { sendSecondStep, signInByPassword, takeEmailLink, takeSecondStep } from '#lib/server/auth/sign-in.server.js';
import { AppError } from '#lib/server/security/errors.js';

export const load: PageServerLoad = async ({locals}) => {
  if (locals.user) redirect(303,'/for-you');
  return {authArtwork:await authArtwork()};
};
type Step = {token:string;ways:SecondStep[];way?:SecondStep;sent?:boolean};
const wrong = (cause: unknown, otherwise: string) => cause instanceof AppError ? {status:cause.status,error:cause.message} : v.isValiError(cause) ? {status:400,error:otherwise} : undefined;
function stepOf(form: FormData): Step {
  const way=form.get('way');
  const ways=String(form.get('ways')??'').split(' ').filter((one): one is SecondStep => secondSteps.includes(one as SecondStep));
  return {token:String(form.get('token')??''),ways,way:ways.find(one => one===way) ?? ways[0]};
}
// Each has a name: SvelteKit refuses a page that has a `default` beside named ones, once it is built.
export const actions = {
  password: async (event) => {
    const form=await event.request.formData();let entered;
    try { entered=await signInByPassword(event,{username:form.get('username'),password:form.get('password')},event.url.searchParams.get('next')); }
    catch (cause) { const said=wrong(cause,'Check your username and password.'); if(!said)throw cause; return fail(said.status,{error:said.error}); }
    if ('step' in entered) return {step:entered.step as Step};
    redirect(303,entered.to);
  },
  step: async (event) => {
    const form=await event.request.formData(),step=stepOf(form);let entered;
    try { entered=await takeSecondStep(event,{token:step.token,way:step.way,code:form.get('code')},event.url.searchParams.get('next')); }
    catch (cause) {
      const said=wrong(cause,'Check the code.'); if(!said)throw cause;
      // Nothing to try again with, so it starts over with the password.
      return fail(said.status,cause instanceof AppError && cause.code==='challenge_over' ? {error:said.error} : {error:said.error,step:{...step,sent:true}});
    }
    redirect(303,entered.to);
  },
  other: async ({request}) => {
    const step=stepOf(await request.formData());
    if (step.way!=='email') return {step};
    try { await sendSecondStep({token:step.token}); return {step:{...step,sent:true}}; }
    catch (cause) { const said=wrong(cause,'Start again.'); if(!said)throw cause; return fail(said.status,cause instanceof AppError && cause.code==='challenge_over' ? {error:said.error} : {error:said.error,step}); }
  },
  link: async (event) => {
    let entered;
    try { entered=await takeEmailLink(event,{link:(await event.request.formData()).get('link')},event.url.searchParams.get('next')); }
    catch (cause) { const said=wrong(cause,'This link doesn’t work.'); if(!said)throw cause; return fail(said.status,{error:said.error}); }
    redirect(303,entered.to);
  },
} satisfies Actions;
