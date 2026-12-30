// How Coast becomes an app of its own where no page may ask for it. What asks is in `install.svelte.ts`.
/** What a page can know of the device it is on. */
export type Device = { agent: string; fingers: number; standalone: boolean };

/** An iPad calls itself a Mac, but no Mac has a screen to touch. */
export const isApple = ({ agent, fingers }: Device) => /\b(?:iPhone|iPad|iPod)\b/.test(agent) || (/\bMacintosh\b/.test(agent) && fingers > 1);
/** How it gets there where no page may ask: with the share button of an iPhone or iPad, or from the menu of Safari on a Mac. */
export function byHand(device: Device): 'home' | 'dock' | undefined {
  if (device.standalone) return;
  if (isApple(device)) return 'home';
  return /\bMacintosh\b.*\bVersion\/[\d.]+.*Safari\//.test(device.agent) && !/\b(?:Chrome|Chromium|Edg|OPR)\//.test(device.agent) ? 'dock' : undefined;
}
