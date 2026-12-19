import assert from 'node:assert/strict';
import test from 'node:test';
import { api, isAbortError } from './api.js';

test('api returns JSON data and forwards request options', async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/monitors');
    assert.equal(options.method, 'POST');
    assert.equal(options.signal, controller.signal);
    assert.equal(options.headers['Content-Type'], 'application/json');
    return {
      status: 201,
      ok: true,
      json: async () => ({ _id: 'monitor-1' })
    };
  };

  try {
    assert.deepEqual(await api('/monitors', {
      method: 'POST',
      signal: controller.signal,
      body: '{}'
    }), { _id: 'monitor-1' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('api handles 204 responses and API errors', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ status: 204, ok: true });
    assert.equal(await api('/monitors/1', { method: 'DELETE' }), null);

    globalThis.fetch = async () => ({
      status: 404,
      ok: false,
      json: async () => ({ error: 'Monitor not found' })
    });
    await assert.rejects(
      api('/monitors/missing'),
      (error) => error.message === 'Monitor not found'
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('isAbortError identifies cancelled fetches', () => {
  assert.equal(isAbortError(new DOMException('Aborted', 'AbortError')), true);
  assert.equal(isAbortError(new Error('Network failure')), false);
});
