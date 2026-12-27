import { expect, test } from 'bun:test';
import { takeTurn, type Phase } from './turn';

/** A turn on a clock that only moves when it is told to. */
function turn(trailer = false) {
  let now = 0, id = 0, waits = new Map<number, { at: number; call: () => void }>();
  const heard: Phase[] = [], state = { next: 0, trailer };
  const one = takeTurn({ hold: 5000, trailer: () => state.trailer, phase: (phase) => heard.push(phase), next: () => state.next++ }, {
    now: () => now, set: (call, wait) => { waits.set(++id, { at: now + wait, call }); return id; }, clear: (timer) => waits.delete(timer as number),
  });
  const pass = (ms: number) => {
    const end = now + ms;
    for (;;) {
      const due = [...waits].filter(([, { at }]) => at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      waits.delete(due[0]); now = due[1].at; due[1].call();
    }
    now = end;
  };
  return { one, heard, state, pass };
}

test('without a trailer it moves on after ten seconds', () => {
  const { one, state, pass } = turn();
  one.running(true);
  pass(9999); expect(state.next).toBe(0);
  pass(1); expect(state.next).toBe(1);
});

test('a trailer starts after five seconds, plays as long as it is, and the picture has five more', () => {
  const { one, heard, state, pass } = turn(true);
  one.running(true);
  pass(5000); expect(one.phase).toBe('trailer');
  one.playing(); pass(180_000); expect(one.phase).toBe('trailer');
  one.ended(); expect(one.phase).toBe('after');
  pass(4999); expect(state.next).toBe(0);
  pass(1); expect(state.next).toBe(1);
  expect(heard).toEqual(['trailer', 'after', 'done']);
});

test('a pause keeps what is left', () => {
  const { one, state, pass } = turn();
  one.running(true); pass(3000); one.running(false); pass(60_000);
  expect(one.phase).toBe('picture');
  one.running(true); pass(1999); expect(one.phase).toBe('picture');
  pass(1); expect(one.phase).toBe('after');
  pass(5000); expect(state.next).toBe(1);
});

test('a trailer that never starts is given up after half a minute', () => {
  const { one, pass } = turn(true);
  one.running(true); pass(5000); pass(29_999); expect(one.phase).toBe('trailer');
  pass(1); expect(one.phase).toBe('after');
});

test('it can start again when it is done, and never after its end', () => {
  const { one, state, pass } = turn();
  one.running(true); pass(10_000); one.again(); expect(one.phase).toBe('picture');
  one.end(); pass(60_000); expect(state.next).toBe(1);
});
