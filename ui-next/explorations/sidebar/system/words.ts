export const statusLabel = { online: 'Online', away: 'Away', busy: 'Busy', offline: 'Hidden' } as const;
export const rules = [
  { id: 'go', name: 'Places, people', left: 'Places', right: 'You' },
  { id: 'mine', name: 'Mine, everyone’s', left: 'Yours', right: 'Everyone' },
  { id: 'kept', name: 'Kept, live', left: 'Kept', right: 'Live' }
] as const;
