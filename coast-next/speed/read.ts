// Says where the time of a step went, from the file `run.ts --profile` wrote.
//   bun coast-next/speed/read.ts <file.cpuprofile> [how many lines]
type Node = { id: number; children?: number[]; callFrame: { functionName: string; lineNumber: number } };
const [file, lines = '30'] = process.argv.slice(2);
const { nodes, samples, timeDeltas } = await Bun.file(file!).json() as { nodes: Node[]; samples: number[]; timeDeltas: number[] };
const byId = new Map(nodes.map((node) => [node.id, node])), above = new Map(nodes.flatMap(({ id, children = [] }) => children.map((child) => [child, id] as const)));
const name = (id: number) => { const { functionName, lineNumber } = byId.get(id)!.callFrame; return `${functionName || '(no name)'}:${lineNumber + 1}`; };
const waits = new Set(nodes.filter(({ callFrame }) => /^\((idle|program|root)\)$/.test(callFrame.functionName)).map(({ id }) => id));

type Stretch = { at: number; ms: number; own: Map<string, number>; whole: Map<string, number> };
const stretch = (at: number): Stretch => ({ at, ms: 0, own: new Map(), whole: new Map() });
const add = (to: Map<string, number>, key: string, ms: number) => to.set(key, (to.get(key) ?? 0) + ms);
const all = stretch(0), busy: Stretch[] = [];
let now = 0, open: Stretch | undefined;
samples.forEach((id, i) => {
  const ms = timeDeltas[i]! / 1000;
  now += ms;
  if (waits.has(id)) return void (open = undefined);
  if (!open) busy.push(open = stretch(now));
  const names = new Set<string>();
  for (let at: number | undefined = id; at !== undefined; at = above.get(at)) names.add(name(at));
  for (const one of [all, open]) { one.ms += ms; add(one.own, name(id), ms); for (const key of names) add(one.whole, key, ms); }
});
const top = (from: Map<string, number>, many: number) => [...from].sort((a, b) => b[1] - a[1]).slice(0, many).map(([key, ms]) => `${ms.toFixed(1).padStart(8)} ${key}`).join('\n');
const print = (title: string, { ms, own, whole }: Stretch, many: number) => console.log(`\n${title}: ${ms.toFixed(1)} ms\nby itself\n${top(own, many)}\nwith all it calls\n${top(whole, many * 2)}`);
print('everything', all, Number(lines));
// What holds up a picture is one long stretch, not the sum.
for (const one of busy.toSorted((a, b) => b.ms - a.ms).slice(0, 3)) print(`busy without a break from ${one.at.toFixed(0)} ms`, one, Math.ceil(Number(lines) / 2));
export {};
