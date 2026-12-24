import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_RANKS, normalizePlayerRank, getPlayerRank, hasPlayerPermission, canAssignPlayerRank } from '../src/systems/PlayerRankSystem.js';

test('rank ladder exposes the project-defined account tiers in order', () => {
  assert.deepEqual(PLAYER_RANKS.map(rank => rank.id), ['player','helper','moderator','super_moderator','administrator','developer','super_developer','co_owner','owner']);
});

test('legacy rank labels normalize without elevating unknown values', () => {
  assert.equal(normalizePlayerRank('Admin'), 'administrator');
  assert.equal(normalizePlayerRank('Co-Owner'), 'co_owner');
  assert.equal(normalizePlayerRank('Super Developer'), 'super_developer');
  assert.equal(normalizePlayerRank('unknown-root'), 'player');
  assert.equal(getPlayerRank('developer').label, 'Developer');
});

test('moderation, item grants, and development permissions are separate', () => {
  assert.equal(hasPlayerPermission('moderator', 'player.kick'), true);
  assert.equal(hasPlayerPermission('moderator', 'items.grant'), false);
  assert.equal(hasPlayerPermission('developer', 'content.manage'), true);
  assert.equal(hasPlayerPermission('developer', 'player.ban'), false);
  assert.equal(hasPlayerPermission('administrator', 'newget.manage'), true);
  assert.equal(hasPlayerPermission('owner', 'server.config.write'), true);
});

test('rank assignment cannot grant equal or higher rank except Owner special case', () => {
  assert.equal(canAssignPlayerRank('administrator', 'moderator'), true);
  assert.equal(canAssignPlayerRank('administrator', 'administrator'), false);
  assert.equal(canAssignPlayerRank('administrator', 'developer'), false);
  assert.equal(canAssignPlayerRank('co_owner', 'administrator'), true);
  assert.equal(canAssignPlayerRank('co_owner', 'co_owner'), false);
  assert.equal(canAssignPlayerRank('co_owner', 'owner'), false);
  assert.equal(canAssignPlayerRank('owner', 'owner'), true);
  assert.equal(canAssignPlayerRank('player', 'helper'), false);
});

test('legacy isAdmin session flag is only a local compatibility fallback', () => {
  assert.equal(hasPlayerPermission('player', 'items.grant', { isAdmin: true }), true);
  assert.equal(hasPlayerPermission('player', 'player.ban', { isAdmin: true }), false);
});
