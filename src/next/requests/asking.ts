// The way to ask for a title, from wherever it stands: a card, its menu, its page. The shell sets it to the page in the sidebar.
export const asking: { open: (mediaId: string, more?: { seasons?: number[]; sharp?: boolean }) => void } = { open: () => {} };
