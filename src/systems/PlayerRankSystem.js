// GROW WORLD account ranks. This is a project-defined permission model,
// not a claim that every rank name exists in the original Growtopia C++ client.
export const PLAYER_RANKS = Object.freeze([
  Object.freeze({ id: 'player', label: 'Player', level: 0 }),
  Object.freeze({ id: 'helper', label: 'Helper', level: 10 }),
  Object.freeze({ id: 'moderator', label: 'Moderator', level: 20 }),
  Object.freeze({ id: 'super_moderator', label: 'Super Moderator', level: 30 }),
  Object.freeze({ id: 'administrator', label: 'Administrator', level: 40 }),
  Object.freeze({ id: 'developer', label: 'Developer', level: 50 }),
  Object.freeze({ id: 'super_developer', label: 'Super Developer', level: 60 }),
  Object.freeze({ id: 'co_owner', label: 'Co-Owner', level: 80 }),
  Object.freeze({ id: 'owner', label: 'Owner', level: 100 })
]);

const RANK_ALIASES = Object.freeze({
  user: 'player',
  mod: 'moderator',
  supermod: 'super_moderator',
  'super-moderator': 'super_moderator',
  admin: 'administrator',
  administrator: 'administrator',
  dev: 'developer',
  'super-developer': 'super_developer',
  superdeveloper: 'super_developer',
  'co-owner': 'co_owner',
  coowner: 'co_owner'
});

const PERMISSIONS = Object.freeze({
  player: [],
  helper: ['support.view_reports'],
  moderator: ['support.view_reports', 'chat.mute', 'player.kick'],
  super_moderator: ['support.view_reports', 'chat.mute', 'player.kick', 'player.ban', 'world.manage'],
  administrator: ['support.view_reports', 'chat.mute', 'player.kick', 'player.ban', 'world.manage', 'items.grant', 'newget.manage', 'roles.assign'],
  developer: ['content.manage', 'assets.manage'],
  super_developer: ['content.manage', 'assets.manage', 'server.config.read'],
  co_owner: ['support.view_reports', 'chat.mute', 'player.kick', 'player.ban', 'world.manage', 'items.grant', 'newget.manage', 'roles.assign', 'content.manage', 'assets.manage', 'server.config.read', 'server.config.write'],
  owner: ['*']
});

const RANK_BY_ID = new Map(PLAYER_RANKS.map(rank => [rank.id, rank]));

export function normalizePlayerRank(value) {
  const key = String(value ?? 'player').trim().toLowerCase().replace(/\\s+/g, '_');
  const id = RANK_ALIASES[key] ?? key;
  return RANK_BY_ID.has(id) ? id : 'player';
}

export function getPlayerRank(value) {
  const id = normalizePlayerRank(value);
  return RANK_BY_ID.get(id);
}

export function hasPlayerPermission(rank, permission, legacy = {}) {
  const id = normalizePlayerRank(rank);
  if (legacy.isAdmin === true && id === 'player') return permission === 'items.grant' || permission === 'newget.manage';
  const granted = PERMISSIONS[id] ?? [];
  return granted.includes('*') || granted.includes(String(permission));
}

export function canAssignPlayerRank(actorRank, targetRank) {
  const actor = getPlayerRank(actorRank);
  const target = getPlayerRank(targetRank);
  if (!actor || !target || actor.id === 'player') return false;
  // Only Owner may grant/revoke Owner. Co-Owner can manage ranks below Co-Owner.
  if (target.id === 'owner') return actor.id === 'owner';
  if (actor.id === 'owner') return true;
  if (actor.id === 'co_owner') return target.level < actor.level;
  return hasPlayerPermission(actor.id, 'roles.assign') && target.level < actor.level;
}

export function listPlayerRankPermissions(rank) {
  const id = normalizePlayerRank(rank);
  return Object.freeze([...(PERMISSIONS[id] ?? [])]);
}
