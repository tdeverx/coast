/** What a card does that nobody gave something to do. A page that has a page for every title says it once here, and one that has more than titles says where the rest goes: a collection or an album by its name. */
export const opens: { title?: (id: string) => void; place?: (page: 'collection' | 'album' | 'studio' | 'person', name: string) => void } = { title: undefined, place: undefined };
