import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PlayerManagementService,
  PlayerManagementUnavailableError,
  PlayerManagementResponseError
} from '../src/systems/PlayerManagementService.js';

test('management operations fail closed when no trusted server adapter exists', async () => {
  const service = new PlayerManagementService();
  await assert.rejects(service.listPlayers(), PlayerManagementUnavailableError);
  await assert.rejects(service.getPlayer('p1'), PlayerManagementUnavailableError);
  await assert.rejects(service.assignRank({ playerId: 'p1', rankId: 'moderator' }), PlayerManagementUnavailableError);
  await assert.rejects(service.revokeRank({ playerId: 'p1', rankId: 'moderator' }), PlayerManagementUnavailableError);
  await assert.rejects(service.getRankHistory({ playerId: 'p1' }), PlayerManagementUnavailableError);
});

test('player listing is delegated to server and pagination is normalized', async () => {
  let request;
  const service = new PlayerManagementService({
    transport: { async listPlayers(input) { request = input; return { players: [{ id: 'p1', rank: 'player' }], nextCursor: 'next' }; } }
  });
  const result = await service.listPlayers({ query: '  alp  ', limit: 500 });
  assert.deepEqual(request, { query: 'alp', limit: 100, cursor: null });
  assert.equal(result.players[0].id, 'p1');
  assert.equal(result.nextCursor, 'next');
  assert.equal(Object.isFrozen(result.players), true);
});

test('rank changes are forwarded to server without local rank mutation', async () => {
  const calls = [];
  const service = new PlayerManagementService({
    transport: {
      async assignRank(input) { calls.push(['assign', input]); return { accepted: true, auditId: 'a1' }; },
      async revokeRank(input) { calls.push(['revoke', input]); return { accepted: false, code: 'FORBIDDEN' }; }
    }
  });
  const assigned = await service.assignRank({ playerId: 'p2', rankId: 'helper', reason: 'Support team' });
  const revoked = await service.revokeRank({ playerId: 'p2', rankId: 'helper', reason: '  End of duty  ' });
  assert.deepEqual(assigned, { accepted: true, auditId: 'a1' });
  assert.deepEqual(revoked, { accepted: false, code: 'FORBIDDEN' });
  assert.deepEqual(calls, [
    ['assign', { playerId: 'p2', rankId: 'helper', reason: 'Support team' }],
    ['revoke', { playerId: 'p2', rankId: 'helper', reason: 'End of duty' }]
  ]);
});

test('rank history is fetched from server and validates response shape', async () => {
  const service = new PlayerManagementService({
    transport: { async getRankHistory(input) {
      assert.deepEqual(input, { playerId: 'p3', limit: 10, cursor: null });
      return { entries: [{ from: 'player', to: 'helper', actorId: 'owner' }] };
    } }
  });
  const result = await service.getRankHistory({ playerId: 'p3', limit: 10 });
  assert.equal(result.entries[0].actorId, 'owner');
  assert.equal(Object.isFrozen(result.entries), true);
});

test('invalid IDs and malformed server responses are rejected', async () => {
  const service = new PlayerManagementService({
    transport: {
      async getPlayer() { return null; },
      async assignRank() { return null; },
      async listPlayers() { return { players: 'not-an-array' }; }
    }
  });
  await assert.rejects(service.getPlayer(''), TypeError);
  await assert.rejects(service.assignRank({ playerId: 'p1', rankId: '' }), TypeError);
  await assert.rejects(service.listPlayers(), /players must be an array/);
});

test('accepted rank mutations require a server-issued audit ID', async () => {
  const service = new PlayerManagementService({
    transport: {
      async assignRank() { return { accepted: true }; },
      async revokeRank() { return { accepted: false, code: 'FORBIDDEN' }; }
    }
  });
  await assert.rejects(
    service.assignRank({ playerId: 'p1', rankId: 'helper' }),
    PlayerManagementResponseError
  );
  assert.deepEqual(
    await service.revokeRank({ playerId: 'p1', rankId: 'helper' }),
    { accepted: false, code: 'FORBIDDEN' }
  );
});

test('player records must have unique IDs and matching detail IDs', async () => {
  const duplicateService = new PlayerManagementService({
    transport: { async listPlayers() {
      return { players: [{ id: 'p1' }, { id: 'p1' }] };
    } }
  });
  await assert.rejects(duplicateService.listPlayers(), /duplicate player IDs/);

  const mismatchService = new PlayerManagementService({
    transport: { async getPlayer() { return { id: 'another-player' }; } }
  });
  await assert.rejects(mismatchService.getPlayer('p1'), PlayerManagementResponseError);
});

test('history rejects malformed entries and oversized cursors', async () => {
  const malformedService = new PlayerManagementService({
    transport: { async getRankHistory() { return { entries: [null] }; } }
  });
  await assert.rejects(
    malformedService.getRankHistory({ playerId: 'p1' }),
    /Invalid rank history entry/
  );
  const cursorService = new PlayerManagementService({
    transport: { async listPlayers() { return { players: [] }; } }
  });
  await assert.rejects(cursorService.listPlayers({ cursor: 'x'.repeat(513) }), /cursor is too long/);
});

