export function canViewAnalytics(viewer: { role: string; access?: { libraryOnly?: boolean } } | null | undefined) {
  return viewer?.role === 'admin' && !viewer.access?.libraryOnly;
}
