// Server-authoritative account and rank management boundary for GROW WORLD.
// This module deliberately has no localStorage fallback and never mutates ranks locally.
export class PlayerManagementUnavailableError extends Error {
  constructor(message = 'Player Management server is not configured.') {
    super(message);
    this.name = 'PlayerManagementUnavailableError';
  }
}

export class PlayerManagementResponseError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PlayerManagementResponseError';
  }
}

const freezeRecord = value => Object.freeze({ ...value });
const normalizeLimit = value => Math.max(1, Math.min(100,
  Number.isFinite(Number(value)) ? Math.trunc(Number(value)) : 50));
const normalizeCursor = value => {
  if (value == null || value === '') return null;
  const cursor = String(value);
  if (cursor.length > 512) throw new TypeError('Pagination cursor is too long.');
  return cursor;
};

export class PlayerManagementService {
  constructor({ transport = null } = {}) {
    this.transport = transport;
  }

  _method(name) {
    const fn = this.transport?.[name];
    if (typeof fn !== 'function') {
      throw new PlayerManagementUnavailableError(
        `Player Management requires a trusted server adapter implementing "${name}".`
      );
    }
    return fn.bind(this.transport);
  }

  async listPlayers({ query = '', limit = 50, cursor = null } = {}) {
    const result = await this._method('listPlayers')({
      query: String(query).trim().slice(0, 80),
      limit: normalizeLimit(limit),
      cursor: normalizeCursor(cursor)
    });
    if (!result || !Array.isArray(result.players)) {
      throw new PlayerManagementResponseError('Invalid Player Management response: players must be an array.');
    }
    const seen = new Set();
    const players = result.players.map(player => {
      if (!player || typeof player !== 'object' || Array.isArray(player)) {
        throw new PlayerManagementResponseError('Invalid player record returned by server.');
      }
      const id = this._requireId(player.id);
      if (seen.has(id)) throw new PlayerManagementResponseError('Server returned duplicate player IDs.');
      seen.add(id);
      return freezeRecord({ ...player, id });
    });
    return Object.freeze({ players: Object.freeze(players), nextCursor: normalizeCursor(result.nextCursor) });
  }

  async getPlayer(playerId) {
    const id = this._requireId(playerId);
    const player = await this._method('getPlayer')({ playerId: id });
    if (!player || typeof player !== 'object' || Array.isArray(player) || String(player.id ?? '') !== id) {
      throw new PlayerManagementResponseError('Invalid player detail returned by server.');
    }
    return freezeRecord(player);
  }

  async assignRank({ playerId, rankId, reason = '' } = {}) {
    return this._rankMutation('assignRank', { playerId, rankId, reason });
  }

  async revokeRank({ playerId, rankId, reason = '' } = {}) {
    return this._rankMutation('revokeRank', { playerId, rankId, reason });
  }

  async _rankMutation(method, { playerId, rankId, reason = '' } = {}) {
    const result = await this._method(method)({
      playerId: this._requireId(playerId),
      rankId: this._requireId(rankId),
      reason: String(reason).trim().slice(0, 240)
    });
    if (!result || typeof result !== 'object' || typeof result.accepted !== 'boolean') {
      throw new PlayerManagementResponseError('Invalid rank-change response from server.');
    }
    if (result.accepted && !this._isValidId(result.auditId)) {
      throw new PlayerManagementResponseError('Accepted rank changes must include a server audit ID.');
    }
    return freezeRecord(result);
  }

  async getRankHistory({ playerId, limit = 50, cursor = null } = {}) {
    const result = await this._method('getRankHistory')({
      playerId: this._requireId(playerId),
      limit: normalizeLimit(limit),
      cursor: normalizeCursor(cursor)
    });
    if (!result || !Array.isArray(result.entries)) {
      throw new PlayerManagementResponseError('Invalid Player Management response: entries must be an array.');
    }
    const entries = result.entries.map(entry => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        throw new PlayerManagementResponseError('Invalid rank history entry returned by server.');
      }
      return freezeRecord(entry);
    });
    return Object.freeze({ entries: Object.freeze(entries), nextCursor: normalizeCursor(result.nextCursor) });
  }

  _isValidId(value) {
    return typeof value === 'string' && value.trim().length > 0 && value.length <= 128;
  }

  _requireId(value) {
    const id = String(value ?? '').trim();
    if (!this._isValidId(id)) throw new TypeError('A valid player/rank ID is required.');
    return id;
  }
}
