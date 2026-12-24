// Fetch-based adapter for a trusted GROW WORLD Player Management API.
// Access tokens are injected per request; this module never persists credentials.
export class PlayerManagementHttpError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR' } = {}) {
    super(message);
    this.name = 'PlayerManagementHttpError';
    this.status = status;
    this.code = code;
  }
}

export class HttpPlayerManagementTransport {
  constructor({
    baseUrl,
    getAccessToken,
    fetchImpl = globalThis.fetch,
    timeoutMs = 10000
  } = {}) {
    if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
      throw new TypeError('A Player Management API base URL is required.');
    }
    const url = new URL(baseUrl);
    const localHost = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(localHost && url.protocol === 'http:')) {
      throw new TypeError('Player Management API must use HTTPS (HTTP is allowed only on localhost).');
    }
    if (url.username || url.password || url.search || url.hash) {
      throw new TypeError('API base URL must not contain credentials, query, or fragment.');
    }
    if (typeof getAccessToken !== 'function') throw new TypeError('getAccessToken callback is required.');
    if (typeof fetchImpl !== 'function') throw new TypeError('Fetch implementation is unavailable.');
    if (!Number.isFinite(timeoutMs) || timeoutMs < 1000 || timeoutMs > 60000) {
      throw new TypeError('timeoutMs must be between 1000 and 60000.');
    }
    this.baseUrl = url.href.replace(/\/$/, '');
    this.getAccessToken = getAccessToken;
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
  }

  async listPlayers({ query = '', limit = 50, cursor = null } = {}) {
    const params = new URLSearchParams({ q: String(query), limit: String(limit) });
    if (cursor) params.set('cursor', String(cursor));
    return this._request('GET', `/players?${params}`);
  }

  async getPlayer({ playerId } = {}) {
    return this._request('GET', `/players/${encodeURIComponent(playerId)}`);
  }

  async assignRank({ playerId, rankId, reason = '' } = {}) {
    return this._request('POST', `/players/${encodeURIComponent(playerId)}/rank`, { rankId, reason });
  }

  async revokeRank({ playerId, rankId, reason = '' } = {}) {
    return this._request('POST', `/players/${encodeURIComponent(playerId)}/rank/revoke`, { rankId, reason });
  }

  async getRankHistory({ playerId, limit = 50, cursor = null } = {}) {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set('cursor', String(cursor));
    return this._request('GET', `/players/${encodeURIComponent(playerId)}/rank-history?${params}`);
  }

  async _request(method, path, body) {
    const token = await this.getAccessToken();
    if (typeof token !== 'string' || !token.trim()) {
      throw new PlayerManagementHttpError('Login diperlukan untuk mengakses Player Management.', {
        status: 401, code: 'AUTH_REQUIRED'
      });
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const headers = { Accept: 'application/json', Authorization: `Bearer ${token}` };
      const options = {
        method, headers, signal: controller.signal,
        credentials: 'omit', cache: 'no-store', redirect: 'error'
      };
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(body);
      }
      const response = await this.fetchImpl(this.baseUrl + path, options);
      let payload = null;
      try { payload = await response.json(); } catch { /* handled below */ }
      if (!response.ok) {
        const code = typeof payload?.code === 'string' ? payload.code : 'HTTP_ERROR';
        const message = typeof payload?.message === 'string'
          ? payload.message.slice(0, 240) : `Player Management request failed (${response.status}).`;
        throw new PlayerManagementHttpError(message, { status: response.status, code });
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new PlayerManagementHttpError('Server returned an invalid JSON response.', {
          status: response.status, code: 'INVALID_RESPONSE'
        });
      }
      return payload;
    } catch (error) {
      if (error instanceof PlayerManagementHttpError) throw error;
      if (error?.name === 'AbortError') {
        throw new PlayerManagementHttpError('Player Management request timed out.', { code: 'TIMEOUT' });
      }
      throw new PlayerManagementHttpError('Player Management server is unavailable.', { code: 'NETWORK_ERROR' });
    } finally {
      clearTimeout(timer);
    }
  }
}
