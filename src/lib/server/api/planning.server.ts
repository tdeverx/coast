import { cancelPlan, completePlan, createPlan, planningData } from '#lib/planning/service.server.js';
import { partyChoices, partyLacks, partyCommand, planParty, plannedParties, plannedParty } from '#lib/planning/parties.server.js';
import { readJsonBody } from '#lib/server/security/request-body.js';

/** What someone planned, and the parties they plan with friends. Nothing for an address there is none of. */
export async function handlePlanning(userId: string, path: string[], method: string, url: URL, request: Request): Promise<unknown> {
  const [, first, second] = path;
  if (first === 'lacks' && path.length === 2 && method === 'GET') return partyLacks(userId, url);
  if (first === 'parties' || first === 'choices') {
    if (first === 'choices') return path.length === 2 && method === 'GET' ? partyChoices(userId, url) : undefined;
    if (method === 'GET') return path.length === 2 ? plannedParties(userId) : path.length === 3 ? plannedParty(userId, second!) : undefined;
    if (method !== 'POST') return;
    return path.length === 2 ? planParty(userId, await readJsonBody(request)) : path.length === 3 ? partyCommand(userId, second!, await readJsonBody(request)) : undefined;
  }
  if (method === 'POST' && path.length === 3 && second === 'complete') return completePlan(userId, first!);
  if (path.length === 1 && method === 'GET') return planningData(userId, url);
  if (path.length === 1 && method === 'POST') return createPlan(userId, await readJsonBody(request));
  if (method === 'DELETE' && path.length === 2) return cancelPlan(userId, first!);
}
