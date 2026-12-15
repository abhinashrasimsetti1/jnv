(function (global) {
  const TOKEN_KEY = 'jnv_access_token';
  const REFRESH_KEY = 'jnv_refresh_token';
  const PROFILE_KEY = 'jnv_profile';

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function getSession() {
    try {
      // Clear any legacy persistent tokens from older builds
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(REFRESH_KEY);
      localStorage.removeItem(PROFILE_KEY);

      const accessToken = sessionStorage.getItem(TOKEN_KEY);
      const refreshToken = sessionStorage.getItem(REFRESH_KEY);
      const rawProfile = sessionStorage.getItem(PROFILE_KEY);
      const profile = rawProfile ? JSON.parse(rawProfile) : null;
      return { accessToken, refreshToken, profile };
    } catch (_err) {
      return { accessToken: null, refreshToken: null, profile: null };
    }
  }

  function setSession({ accessToken, refreshToken, profile }) {
    if (accessToken) sessionStorage.setItem(TOKEN_KEY, accessToken);
    if (refreshToken) sessionStorage.setItem(REFRESH_KEY, refreshToken);
    if (profile) sessionStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  }

  function clearSession() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
    sessionStorage.removeItem(PROFILE_KEY);
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(PROFILE_KEY);
  }

  async function tryRefreshToken() {
    const { refreshToken } = getSession();
    if (!refreshToken) return false;

    try {
      const res = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken })
      });
      if (!res.ok) return false;
      const data = await res.json();
      setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken
      });
      return true;
    } catch (_err) {
      return false;
    }
  }

  async function request(path, options = {}, allowRetry = true) {
    const { accessToken } = getSession();
    const headers = Object.assign({}, options.headers || {});
    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (accessToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch(path, {
      ...options,
      headers,
      body: options.body && typeof options.body === 'object' && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body
    });

    if (res.status === 401 && allowRetry && path !== '/api/auth/login' && path !== '/api/auth/refresh') {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        return request(path, options, false);
      }
      clearSession();
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function showFeedback(el, type, message) {
    if (!el) return;
    el.className = `form-feedback show ${type}`;
    el.textContent = message;
  }

  function clearFeedback(el) {
    if (!el) return;
    el.className = 'form-feedback';
    el.textContent = '';
  }

  async function uploadFile(endpoint, file, folder) {
    var fd = new FormData();
    fd.append('folder', folder);
    fd.append('file', file);
    return request(endpoint, {
      method: 'POST',
      body: fd
    });
  }

  global.jnvApi = {
    escapeHtml,
    formatDate,
    getSession,
    setSession,
    clearSession,
    request,
    uploadFile,
    showFeedback,
    clearFeedback
  };
})(window);
