// What the Kasdeck page sees: window.kasdeck. It holds no secrets and decides nothing, it only passes questions on.
(() => {
  if (window.kasdeck || !['https://kasdeck.com', 'https://kasdeck.onrender.com', 'http://localhost:4321'].includes(location.origin) || window.top !== window) return;
  const open = new Map(), heard = {}; let n = 0;
  const ask = (method, params) => new Promise((yes, no) => { const id = ++n; open.set(id, { yes, no }); window.postMessage({ kasdeckWallet: 'ask', id, method, params }, location.origin); });
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin) return; const m = e.data;
    if (m?.kasdeckWallet === 'event') { for (const f of heard[m.name] || []) { try { f(m.data); } catch { /* the page's own problem */ } } return; }
    if (m?.kasdeckWallet !== 'answer' || !open.has(m.id)) return;
    const p = open.get(m.id); open.delete(m.id);
    if (m.error) p.no(Object.assign(new Error(m.error.message), { code: m.error.code })); else p.yes(m.result);
  });
  Object.defineProperty(window, 'kasdeck', { value: Object.freeze({
    isKasdeck: true, version: '0.4.1',
    requestAccounts: () => ask('requestAccounts'), getAccounts: () => ask('getAccounts'), getPublicKey: () => ask('getPublicKey'), getNetwork: async () => 'kaspa_mainnet',
    signPskt: (p) => ask('signPskt', { txJsonString: p?.txJsonString, signInputs: p?.options?.signInputs, notes: p?.notes }), signMessage: (m) => ask('signMessage', { message: m }), disconnect: () => ask('disconnect'),
    getSession: () => ask('getSession'), startSession: () => ask('startSession'), stopSession: () => ask('stopSession'),
    on: (name, f) => { (heard[name] ??= new Set()).add(f); }, removeListener: (name, f) => { heard[name]?.delete(f); },
  }) });
})();
