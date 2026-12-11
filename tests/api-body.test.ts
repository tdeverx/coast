import { expect, test } from 'bun:test';
import { POST } from '../src/routes/api/v1/[...path]/+server';
import { readJsonBody } from '../src/lib/server/security/request-body';

const user = {
  id: crypto.randomUUID(),
  username: 'body-test',
  email: null,
  role: 'user' as const,
  settings: {},
};

async function upNext(body: string, contentType = 'application/json') {
  const url = new URL('http://localhost/api/v1/up-next');
  return POST({
    request: new Request(url, {
      method: 'POST',
      headers: { 'content-type': contentType },
      body,
    }),
    url,
    params: { path: 'up-next' },
    locals: { user, expiresAt: null, setup: false },
  } as Parameters<typeof POST>[0]);
}

test('Up next uses the shared JSON content-type and size limits before writing', async () => {
  expect((await upNext('{}', 'text/plain')).status).toBe(415);
  expect((await upNext(JSON.stringify({ padding: 'x'.repeat(1_048_576) }))).status).toBe(413);
});

test('Up next rejects malformed and non-object JSON consistently', async () => {
  for (const body of ['{', 'null', '[]']) {
    const response = await upNext(body);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: 'Supply a JSON object.',
      code: 'invalid_input',
    });
  }
});

function interruptedRequest(cause: Error) {
  return new Request('http://localhost/api/v1/session/heartbeat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"status":"on'));
        queueMicrotask(() => controller.error(cause));
      },
    }),
  });
}

test('an incomplete incoming body reset is cancelled before dispatch, even before the signal aborts', async () => {
  for (const cause of [Object.assign(new Error('socket reset'), { code: 'ECONNRESET' }),
    new DOMException('client closed', 'AbortError')]) {
    const request = interruptedRequest(cause), url = new URL(request.url);
    expect(request.signal.aborted).toBe(false);
    const response = await POST({ request, url, params: { path: 'session/heartbeat' },
      locals: { user, expiresAt: null, setup: false } } as Parameters<typeof POST>[0]);
    expect(response.status).toBe(499);
    expect(await response.json()).toEqual({ error: 'The request body was interrupted.', code: 'request_aborted' });
    expect(request.body?.locked).toBe(false);
  }
});

test('unrelated incoming body failures are not mistaken for a client disconnect', async () => {
  const failure = Object.assign(new Error('input failure'), { code: 'EIO' });
  await expect(readJsonBody(interruptedRequest(failure))).rejects.toBe(failure);
});

test('a fully supplied body remains readable after its client disconnects', async () => {
  const controller = new AbortController();
  const request = new Request('http://localhost/api/v1/session/status', { method: 'POST',
    headers: { 'content-type': 'application/json' }, body: '{"status":"online"}', signal: controller.signal });
  controller.abort();
  expect(await readJsonBody(request)).toEqual({ status: 'online' });
});
