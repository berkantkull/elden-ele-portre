'use strict';

const portraitRooms = (() => {
  const endpoint = 'https://elden-ele-portre-odalar.berkantkull.chatgpt.site/api/rooms';
  const base = 'elden-ele-room:';
  const pattern = /^[0-9a-f]{16}$/;

  function address(code) {
    const url = new URL(location.href);
    url.search = '';
    url.hash = 'r=' + code;
    return url.href;
  }

  function session(code) {
    try {
      const saved = JSON.parse(localStorage.getItem(base + code) || 'null');
      if (saved && /^[0-9a-f]{16}$/.test(saved.id) && /^[0-9a-f]{64}$/.test(saved.token)) return saved;
    } catch {}
    return null;
  }

  function save(code, value) {
    try {
      localStorage.setItem(base + code, JSON.stringify(value));
    } catch {}
  }

  async function request(url, options) {
    let response;
    try {
      response = await fetch(url, { ...options, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(12000) });
    } catch {
      throw new Error('Odaya ulaşılamadı. Bağlantını kontrol edip tekrar dene.');
    }
    let result;
    try {
      result = await response.json();
    } catch {
      throw new Error('Oda servisine ulaşılamadı. Tekrar dene.');
    }
    if (!response.ok) {
      const problem = new Error(result.error || 'Oda işlemi tamamlanamadı.');
      problem.status = response.status;
      throw problem;
    }
    return result;
  }

  function read(code, version = 0) {
    const url = new URL(endpoint);
    url.searchParams.set('room', code);
    if (version) url.searchParams.set('after', String(version));
    return request(url);
  }

  function act(action, details, token) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return request(endpoint, { method: 'POST', headers, body: JSON.stringify({ action, ...details }) });
  }

  return { address, session, save, read, act, pattern };
})();
