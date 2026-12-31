// How the score on trial does against today's match, on titles rated since. Totals only: no names, no titles.
import { closeDb } from '../src/lib/server/db';
import { trialTotals } from '../src/lib/social/taste-trial.server';

try {
  const totals = await trialTotals();
  if (!totals.length) console.log('Nothing to compare yet. Is COAST_TASTE_TRIAL=1 set, and has anyone rated something since?');
  for (const row of totals) console.log(JSON.stringify(row));
} finally { await closeDb(); }
