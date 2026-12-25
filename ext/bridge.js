// Carries messages between the page and the wallet. The wallet itself checks which site is asking.
window.addEventListener('message', async (e) => {
  if (e.source !== window || e.origin !== location.origin || e.data?.kasdeckWallet !== 'ask') return;
  const { id, method, params } = e.data; let r;
  try { r = await chrome.runtime.sendMessage({ to: 'site', method, params }); } catch { r = { error: { code: -1, message: 'The Kasdeck Wallet was updated. Refresh this page.' } }; }
  window.postMessage({ kasdeckWallet: 'answer', id, ...(r || { error: { code: -1, message: 'The wallet did not answer.' } }) }, location.origin);
});
chrome.runtime.onMessage.addListener((m) => { if (m?.to === 'page') window.postMessage({ kasdeckWallet: 'event', name: m.name, data: m.data }, location.origin); });
