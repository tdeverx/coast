import { administratorSettings, settingsSections } from './sections.js';

export function settingsTarget(href: string, base: Pick<URL, 'href' | 'origin'>) {
  let url: URL;
  try { url = new URL(href, base.href); } catch { return null; }
  if (url.origin !== base.origin || url.username || url.password || url.href.length > 2048) return null;
  const owner = url.searchParams.get('owner');
  const profiles: {owner?:string} | undefined = url.pathname === '/home-profiles'
    ? owner && /^[a-f0-9-]{36}$/i.test(owner) ? {owner} : !owner && url.searchParams.get('manage') === '1' ? {} : undefined
    : undefined;
  const section = settingsSections.find(([id]) => url.pathname === `/settings/${id}`)?.[0];
  if (!profiles && !section && url.pathname !== '/settings') return null;
  return {
    kind: 'settings' as const,
    href: url.pathname + url.search + url.hash,
    profiles,
    admin: !!profiles?.owner || administratorSettings.some(([id]) => id === section),
    section,
  };
}

export function settingsTargetAllowed(target: NonNullable<ReturnType<typeof settingsTarget>>, viewer: {
  role: string; access?: { libraryOnly?: boolean };
}) {
  if (target.admin && viewer.role !== 'admin' || target.profiles && viewer.access?.libraryOnly) return false;
  return !viewer.access?.libraryOnly || !target.section || ['account', 'appearance', 'features'].includes(target.section);
}
