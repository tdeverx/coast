import type { PartyItem, PartyLineClosed, PartyMessage, PartyMessages, PartyTimeline } from './model';

type Source = Pick<EventSource, 'addEventListener' | 'close'>;
export type PartyLineOptions = {
  /** Where its messages and events are. The party of a shared link has a place of its own. */
  base?: string;
  /** The newest message number this browser already has. Without it, the line starts with the latest messages. */
  after?: number;
  /** Go to this position when `seek` is set, also when the jump is small. */
  ontimeline?: (timeline: PartyTimeline) => void;
  /** Another item is on, or the first one this line reports. Its timeline follows once it changes. */
  onitem?: (item: PartyItem) => void;
  /** Once for each message, oldest first. */
  onmessage?: (message: PartyMessage) => void;
  /** The host hid this message, or an administrator deleted it. */
  onremoved?: (id: string) => void;
  /** The line came up or went down. While it is down, the heartbeat asks for `line.last`. */
  onchange?: (up: boolean) => void;
  /** Over for good: the party ended, or this person is no longer in it. It is not called after `close()`. */
  onclosed?: (reason: PartyLineClosed) => void;
  /** For tests. */
  open?: (url: string) => Source;
  read?: (url: string) => Promise<PartyMessages>;
};
export type PartyLine = {
  readonly up: boolean;
  /** The newest message number seen; undefined before the first answer. */
  readonly last: number | undefined;
  /** Hand over the `chat` of a heartbeat that asked for newer messages. */
  receive(chat: PartyMessages): void;
  close(): void;
};

/** What a browser keeps of what was said. */
const keptMessages = 300;
export const withMessage = (all: PartyMessage[], next: PartyMessage) => all.some(({ id }) => id === next.id) ? all : [...all, next].slice(-keptMessages);

/** The server pings every 25 seconds, so this long without a word means the connection is dead. */
const silenceMs = 60_000;
export function retryDelay(attempt: number, random = Math.random()) {
  return Math.min(30_000, 1_000 * 2 ** attempt) * (0.5 + random / 2);
}
async function readPage(url: string): Promise<PartyMessages> {
  const response = await fetch(url, { headers: { accept: 'application/json' } });
  if (!response.ok) throw new Error(`Party messages answered ${response.status}.`);
  return response.json();
}

export function openPartyLine(roomId: string, options: PartyLineOptions = {}): PartyLine {
  const base = options.base ?? `/api/v1/synced/${encodeURIComponent(roomId)}`;
  const open = options.open ?? (url => new EventSource(url)), read = options.read ?? readPage;
  let last = options.after, up = false, over = false, attempt = 0, revision = 0, item = '';
  let source: Source | undefined, retry: ReturnType<typeof setTimeout> | undefined, silence: ReturnType<typeof setTimeout> | undefined;
  /** Messages that arrive while older ones are being read; null when nothing is being read. */
  let waiting: PartyMessage[] | null = null;

  function setUp(value: boolean) {
    if (up === value) return;
    up = value;
    options.onchange?.(value);
  }
  function deliver(message: PartyMessage) {
    if (message.number !== null) {
      if (message.number <= (last ?? 0)) return;
      last = message.number;
    }
    options.onmessage?.(message);
  }
  function take(page: PartyMessages) {
    for (const message of page.messages) deliver(message);
    last = Math.max(last ?? 0, page.last);
    if (page.more) void catchUp();
  }
  async function catchUp() {
    if (waiting) return;
    waiting = [];
    try {
      for (let more = true; more && !over;) {
        const page = await read(`${base}/messages?after=${last ?? 0}`);
        if (over) return;
        for (const message of page.messages) deliver(message);
        last = Math.max(last ?? 0, page.last);
        ({ more } = page);
      }
    } catch {
      // The next ping shows the same gap. Held messages would hide it, so they are read again instead.
      waiting = waiting?.filter(message => message.number === null) ?? null;
    }
    const held: PartyMessage[] = waiting ?? [];
    waiting = null;
    if (!over) for (const message of held) deliver(message);
  }
  function hear() {
    clearTimeout(silence);
    silence = setTimeout(reconnect, silenceMs);
  }
  function drop() {
    clearTimeout(silence);
    clearTimeout(retry);
    source?.close();
    source = undefined;
    if (!over) setUp(false);
  }
  function reconnect() {
    drop();
    retry = setTimeout(connect, retryDelay(attempt++));
  }
  function finish() {
    drop();
    over = true;
    up = false;
  }
  function connect() {
    const current = source = open(last === undefined ? `${base}/events` : `${base}/events?after=${last}`);
    const on = (event: string, act: (data: any) => void) => current.addEventListener(event, raw => {
      if (source !== current) return;
      hear();
      act(JSON.parse((raw as MessageEvent<string>).data));
    });
    hear();
    on('item', (next: PartyItem) => {
      if (next.revision < revision) return;
      revision = next.revision;
      const key = JSON.stringify(next.item);
      if (key === item) return;
      item = key;
      options.onitem?.(next);
    });
    on('timeline', (timeline: PartyTimeline) => {
      if (timeline.revision < revision) return;
      ({ revision } = timeline);
      options.ontimeline?.(timeline);
    });
    on('messages', (page: PartyMessages) => {
      attempt = 0;
      take(page);
      setUp(true);
    });
    on('message', (message: PartyMessage) => { if (waiting) waiting.push(message); else deliver(message); });
    on('removed', ({ id }: { id: string }) => options.onremoved?.(id));
    on('ping', ({ number }: { number: number }) => { if (number > (last ?? 0)) void catchUp(); });
    on('restart', reconnect);
    on('closed', ({ reason }: { reason: PartyLineClosed }) => {
      finish();
      options.onclosed?.(reason);
    });
    current.addEventListener('error', () => { if (source === current) reconnect(); });
  }
  connect();
  return {
    get up() { return up; },
    get last() { return last; },
    receive(chat) { if (!over && !waiting) take(chat); },
    close: finish,
  };
}
