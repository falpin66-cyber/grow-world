import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HttpPlayerManagementTransport,
  PlayerManagementHttpError
} from '../src/systems/HttpPlayerManagementTransport.js';

const response = (payload, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  async json() { return payload; }
});

test('transport requires HTTPS and an injected token provider', () => {
  assert.throws(() => new HttpPlayerManagementTransport({
    baseUrl: 'http://example.com', getAccessToken: async () => 'token'
  }), /HTTPS/);
  assert.throws(() => new HttpPlayerManagementTransport({
    baseUrl: 'https://example.com'
  }), /getAccessToken/);
  assert.doesNotThrow(() => new HttpPlayerManagementTransport({
    baseUrl: 'http://localhost:3000/api', getAccessToken: async () => 'token'
  }));
});

test('requests use injected bearer token without persisting it', async () => {
  let request;
  const transport = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test/v1',
    getAccessToken: async () => 'short-lived-token',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return response({ players: [] });
    }
  });
  const result = await transport.listPlayers({ query: 'Alpin', limit: 25 });
  assert.deepEqual(result, { players: [] });
  assert.match(request.url, /^https:\/\/api\.example\.test\/v1\/players\?/);
  assert.equal(request.options.headers.Authorization, 'Bearer short-lived-token');
  assert.equal(request.options.credentials, 'omit');
  assert.equal(request.options.cache, 'no-store');
  assert.equal(request.options.redirect, 'error');
});

test('missing access token fails before any network request', async () => {
  let called = false;
  const transport = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test',
    getAccessToken: async () => null,
    fetchImpl: async () => { called = true; return response({}); }
  });
  await assert.rejects(transport.listPlayers(), error =>
    error instanceof PlayerManagementHttpError && error.code === 'AUTH_REQUIRED'
  );
  assert.equal(called, false);
});

test('rank mutations use distinct server endpoints and JSON bodies', async () => {
  const calls = [];
  const transport = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test',
    getAccessToken: async () => 'token',
    fetchImpl: async (url, options) => {
      calls.push({ url, options });
      return response({ accepted: false, code: 'FORBIDDEN' });
    }
  });
  await transport.assignRank({ playerId: 'player 1', rankId: 'helper', reason: 'Support' });
  await transport.revokeRank({ playerId: 'player 1', rankId: 'helper', reason: 'End duty' });
  assert.match(calls[0].url, /players\/player%201\/rank$/);
  assert.match(calls[1].url, /players\/player%201\/rank\/revoke$/);
  assert.deepEqual(JSON.parse(calls[0].options.body), { rankId: 'helper', reason: 'Support' });
  assert.deepEqual(JSON.parse(calls[1].options.body), { rankId: 'helper', reason: 'End duty' });
});

test('HTTP authorization errors preserve status and server error code', async () => {
  const transport = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test',
    getAccessToken: async () => 'token',
    fetchImpl: async () => response({ code: 'FORBIDDEN', message: 'Insufficient permission' }, 403)
  });
  await assert.rejects(transport.getPlayer({ playerId: 'p1' }), error =>
    error instanceof PlayerManagementHttpError &&
    error.status === 403 && error.code === 'FORBIDDEN'
  );
});

test('malformed success response and network failures are rejected', async () => {
  const malformed = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test',
    getAccessToken: async () => 'token',
    fetchImpl: async () => response(null)
  });
  await assert.rejects(malformed.listPlayers(), /invalid JSON response/);
  const offline = new HttpPlayerManagementTransport({
    baseUrl: 'https://api.example.test',
    getAccessToken: async () => 'token',
    fetchImpl: async () => { throw new Error('offline'); }
  });
  await assert.rejects(offline.listPlayers(), error => error.code === 'NETWORK_ERROR');
});
