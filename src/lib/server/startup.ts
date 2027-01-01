import {stopSteamAppInfo} from '#lib/providers/steam/pics.server.js';
import {tastePreviewUser} from '../social/taste-preview-access.server';
import { initializeReadingCache, stopReadingCache } from '#lib/reading/cache.server.js';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { dataDirectory, initializeCredentialKey } from './security/credentials';
import { startQueueWorker, stopQueueWorker } from './queue';
import { stopProviderMaintenance } from '#lib/providers/maintenance.server.js';
import { runtimeEvidence } from './diagnostics/runtime';
import {closeDb} from './db';
import { closeAllLines } from '#lib/playback/synced/lines.server.js';
import { dressEveryone } from '#lib/core/profile/avatar-storage.server.js';
import { getConfig } from './config';
import { classifyFailure, logDiagnostic } from './diagnostics';
import { readCopies, saveCopies } from './storage/artwork-copies.server';
import { startPushes, stopPushes } from './push/round.server';
import { startDiscord, stopDiscord } from '#lib/providers/discord/status.server.js';
import { startBackupScheduler } from '#lib/backups/service.server.js';

type Runtime = { register?: () => void; initialization: Promise<void>; stop: () => void };
const runtimeKey=Symbol.for('coast.platform.runtime');
const processState=globalThis as typeof globalThis & {[runtimeKey]?:Runtime};
const shutdownKey=Symbol.for('coast.platform.shutdown');
const shutdownState=globalThis as typeof globalThis & {[shutdownKey]?: {started: boolean; closing?: Promise<void>}};
const shutdown=shutdownState[shutdownKey]??= {started:false};
export function platformStopping() { return shutdown.started; }
/** The adapter stops HTTP; stop new background work and bound pool draining. */
export function stopPlatform(): Promise<void> {
  shutdown.started=true;
  closeAllLines();
  return shutdown.closing ??= Promise.resolve().then(() => processState[runtimeKey]?.stop()).catch(() => {})
    .then(() => Promise.all([stopReadingCache(), saveCopies()])).catch(() => {})
    .then(() => closeDb({timeout:1})).catch(() => {});
}
const onShutdown = () => { void stopPlatform(); };
/**
 * HTTP and the database are closed, so nothing can be saved any more. A job's request to a slow service would still
 * keep the process alive until it times out, and that time is the database's to close in.
 */
const onServerClosed = () => { void stopPlatform().then(() => process.exit(0)); };
/** Invoke from the server init hook, never during prerender/build. */
export function initializePlatform(registerHandlers?: () => void): Promise<void> {
  if (platformStopping()) return Promise.reject(new Error('Coast is stopping.'));
  const current=processState[runtimeKey];
  if(current&&current.register===registerHandlers)return current.initialization;
  // SSR reloads must replace the old workers and handlers together, just like the ORM.
  current?.stop();
  let stopBackups: (() => void) | undefined;
  const stop=()=>{
    stopBackups?.();
    stopQueueWorker();stopProviderMaintenance();stopSteamAppInfo();stopPushes();stopDiscord();
    void stopReadingCache().catch(() => {});
    runtimeEvidence.stop();
    process.off('SIGTERM',onShutdown);process.off('SIGINT',onShutdown);
    // The server closes after this when Coast stops, and only then may the process end.
    if(!shutdown.started)process.off('sveltekit:shutdown',onServerClosed);
  };
  const runtime:Runtime={register:registerHandlers,stop,initialization:Promise.resolve()};
  processState[runtimeKey]=runtime;
  runtime.initialization=(async () => {
    for (const directory of ['artwork', 'runtime'])
      await mkdir(join(dataDirectory(), directory), { recursive: true, mode: 0o700 });
    await initializeCredentialKey();
    await initializeReadingCache();
    if(processState[runtimeKey]!==runtime)return;
    registerHandlers?.();
    // Nobody waits for a picture, and the next start tries again.
    void dressEveryone().catch((cause) => logDiagnostic('warn','application.failed',{operation:'settings',failure:classifyFailure(cause)}));
    // The same for the pictures already here. What went wrong is logged where they are kept.
    void getConfig().then(({ artworkCopiesGiB }) => readCopies(artworkCopiesGiB)).catch(() => {});
    runtimeEvidence.start();
    process.once('SIGTERM',onShutdown);process.once('SIGINT',onShutdown);
    process.once('sveltekit:shutdown',onServerClosed);
    // A private taste replay uses a copy with real provider credentials; its dedicated
    // worker runs only the candidate job, never copied sync, delivery or backup jobs.
    if (!tastePreviewUser(process.env.COAST_TASTE_PREVIEW_USER)) {
      startQueueWorker();
      stopBackups = startBackupScheduler();
      startPushes();
      startDiscord();
    }
  })();
  return runtime.initialization;
}
