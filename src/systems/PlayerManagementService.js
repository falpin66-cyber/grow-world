// Server-authoritative account and rank management boundary for GROW WORLD.
// This module deliberately has no localStorage fallback and never mutates ranks locally.
export class PlayerManagementUnavailableError extends Error {
  constructor(message = 'Player Management server is not configured.') {
    super(message);
    this.name = 'PlayerManagementUnavailableError';
  }
}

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
    const safeLimit = Math.max(1, Math.min(100, Number.isFinite(Number(limit)) ? Math.trunc(Number(limit)) : 50));
    const result = await this._method('listPlayers')({
      query: String(query).trim().slice(0, 80),
      limit: safeLimit,
      cursor: cursor == null ? null : String(cursor)
    });
    if (!result || !Array.isArray(result.players)) {
      throw new TypeError('Invalid Player Management response: players must be an array.');
    }
    return Object.freeze({
      players: Object.freeze(result.players.map(player => Object.freeze({ ...player }))),
      nextCursor: result.nextCursor == null ? null : String(result.nextCursor)
    });
  }

  async getPlayer(playerId) {
    return this._method('getPlayer')({ playerId: this._requireId(playerId) });
  }

  async assignRank({ playerId, rankId, reason = '' } = {}) {
    return this._method('assignRank')({
      playerId: this._requireId(playerId),
      rankId: this._requireId(rankId),
      reason: String(reason).trim().slice(0, 240)
    });
  }

  async revokeRank({ playerId, rankId, reason = '' } = {}) {
    return this._method('revokeRank')({
      playerId: this._requireId(playerId),
      rankId: this._requireId(rankId),
      reason: String(reason).trim().slice(0, 240)
    });
  }

  async getRankHistory({ playerId, limit = 50, cursor = null } = {}) {
    const result = await this._method('getRankHistory')({
      playerId: this._requireId(playerId),
      limit: Math.max(1, Math.min(100, Number.isFinite(Number(limit)) ? Math.trunc(Number(limit)) : 50)),
      cursor: cursor == null ? null : String(cursor)
    });
    if (!result || !Array.isArray(result.entries)) {
      throw new TypeError('Invalid Player Management response: entries must be an array.');
    }
    return Object.freeze({
      entries: Object.freeze(result.entries.map(entry => Object.freeze({ ...entry }))),
      nextCursor: result.nextCursor == null ? null : String(result.nextCursor)
    });
  }

  _requireId(value) {
    const id = String(value ?? '').trim();
    if (!id || id.length > 128) throw new TypeError('A valid player/rank ID is required.');
    return id;
  }
}
