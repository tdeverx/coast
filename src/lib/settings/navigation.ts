import { administratorSettings, settingsSections } from './sections.js';

export const settingsSidebarHref = '/settings?panel=sidebar';

export function settingsTarget(href: string, base: Pick<URL, 'href' | 'origin'>) {
  let url: URL;
  try { url = new URL(href, base.href); } catch { return null; }
  if (url.origin !== base.origin || url.username || url.password || url.href.length > 2048) return null;
  const section = settingsSections.find(([id]) => url.pathname === `/settings/${id}`)?.[0];
  if (!section && url.pathname !== '/settings') return null;
  return {
    kind: 'settings' as const,
    href: url.pathname + url.search + url.hash,
    sidebar: url.searchParams.get('panel') === 'sidebar',
    admin: administratorSettings.some(([id]) => id === section),
    section,
  };
}

export function settingsTargetAllowed(target: NonNullable<ReturnType<typeof settingsTarget>>, viewer: {
  role: string; access?: { libraryOnly?: boolean };
}) {
  if (target.admin && viewer.role !== 'admin') return false;
  return !viewer.access?.libraryOnly || !target.section || ['account', 'appearance', 'features'].includes(target.section);
}
