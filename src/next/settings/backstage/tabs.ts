import { server } from '../list';

/** The areas there are something to set in today. The overview, requests and automations come with what they show. */
export const tabs = server.map(({ id, label, icon }) => ({ value: id, label, icon }));
