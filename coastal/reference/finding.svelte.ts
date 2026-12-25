import { tick } from 'svelte';
import type { IconName, TileContent } from '../index';
import { entries, folders } from './state.svelte';

export const folderIcons: Record<string, IconName> = { Guide: 'book', Elements: 'sparkle', Layout: 'crop', Materials: 'layers', Effects: 'snow', Studio: 'image', Charts: 'calendar', Tokens: 'ruler', Tools: 'sliders' };
export const inFolder = (folder: string) => entries.filter((entry) => entry.folder === folder);
export const pieces = (many: number) => `${many} ${many === 1 ? 'page' : 'pages'}`;
type Found = TileContent & { to: { folder?: string; entry?: string } };

/** What the search along the top knows: every page by name, use and folder. */
export class Finding {
  open = $state(false);
  query = $state('');
  folder = $state<string>();
  cursor = $state(0);
  input = $state<HTMLInputElement>();
  element = $state<HTMLElement>();
  constructor(private here: () => string | undefined, private go: (id: string) => void) {}

  readonly list: Found[] = $derived.by(() => {
    const words = this.query.trim().toLowerCase();
    if (!words && !this.folder) return [
      ...folders.map((folder): Found => ({ id: `find-in-${folder}`, label: folder, line: String(inFolder(folder).length), icon: folderIcons[folder]!, fit: 'half', opens: true, to: { folder } })),
      { id: 'find-all', label: 'Everything', icon: 'home', fit: 'line', here: !this.here(), to: {} },
    ];
    const near = entries.filter((entry) => (!this.folder || entry.folder === this.folder) && `${entry.name} ${entry.folder} ${entry.about}`.toLowerCase().includes(words));
    // Whoever types a name wants that one, and not everything that is said to be used with it.
    const rank = (name: string) => (name.toLowerCase().startsWith(words) ? 0 : name.toLowerCase().includes(words) ? 1 : 2);
    return near.sort((a, b) => rank(a.name) - rank(b.name)).map(({ id, name, folder }): Found => ({ id: `find-${id}`, label: name, line: this.folder ? undefined : folder, icon: folderIcons[folder]!, fit: 'line', here: this.here() === id, to: { entry: id } }));
  });
  get current() { return this.list[Math.min(this.cursor, this.list.length - 1)]; }
  show = () => { this.open = true; void tick().then(() => this.input?.focus({ preventScroll: true })); };
  hide = () => { this.open = false; this.query = ''; this.folder = undefined; this.cursor = 0; this.element?.focus({ preventScroll: true }); };
  type = (text: string) => { this.query = text; this.cursor = 0; };
  back = () => { this.folder = undefined; this.cursor = 0; };
  pick = ({ to }: Found) => { if (to.folder) { this.folder = to.folder; this.query = ''; this.cursor = 0; } else { this.hide(); this.go(to.entry ?? 'all'); } };
  keydown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step) this.cursor = (Math.min(this.cursor, this.list.length - 1) + step + this.list.length) % Math.max(1, this.list.length);
    else if (event.key === 'Enter') { if (this.current) this.pick(this.current); }
    else if (event.key === 'Backspace' && !this.query && this.folder) this.back();
    else if (event.key === 'Escape') { if (this.query) this.type(''); else this.hide(); }
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  /** From anywhere on the page. */
  shortcut = (event: KeyboardEvent) => {
    const writing = event.target instanceof Element && event.target.closest('input, textarea');
    if ((event.key === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !writing)) { event.preventDefault(); this.show(); }
  };
}
