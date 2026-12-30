import type { BackupStatus } from '#lib/backups/model.js';
import { lately, time } from '../../when';
import { written } from 'coastal/plain';

const size = (bytes: number) => `${(bytes / 1024 ** 2).toLocaleString('en-GB', { maximumFractionDigits: 1 })} MB`;
const when = (date: string) => `${written(new Date(date), { day: 'numeric', month: 'long' })} at ${time(date)}`;
/** How it stands with the backups, in one line. */
export function lines({ available, policy, state: now, error, latest }: BackupStatus) {
  if (!available) return 'Only with the database Coast brings itself';
  if (!policy.recipient) return 'Needs a recovery certificate first';
  const last = latest ? `Last: ${when(latest.completedAt)}, ${size(latest.bytes)}` : 'None yet';
  return now === 'queued' ? 'Starts in a moment' : now === 'running' ? 'Being made' : [(error ?? (now === 'failed' ? 'The last one didn’t work' : '')).replace(/\.$/, ''), last].filter(Boolean).join('. ');
}
/** The same in a few words, for where there is only room for those. */
export function shortly({ available, policy, state: now, latest }: BackupStatus) {
  if (!available || !policy.recipient) return 'Not set up';
  return now === 'queued' || now === 'running' ? 'Being made' : now === 'failed' ? 'The last one failed' : latest ? `Last one ${lately(latest.completedAt)}` : 'None yet';
}
