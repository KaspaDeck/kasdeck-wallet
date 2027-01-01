// What the wallet is worth now and how that moved in 24 hours. It compares what is held now at both prices, so money sent in or out does not count as a gain.
export function worth({ kas = 0, usd = 0, line = [], coins = [] }) {
  const then = line[0]?.[1] || null; let now = kas, was = kas;
  const list = coins.filter((c) => c.amount > 0 && c.price > 0).map((c) => { const v = c.amount * c.price; now += v; was += c.change > -1 ? v / (1 + c.change) : v; return { ...c, kas: v, usd: v * usd }; }).sort((a, b) => b.kas - a.kas);
  const total = now * usd, before = then ? was * then : null;
  return { total, coins: list, kasMove: then && usd ? usd / then - 1 : null, move: before > 0 ? total / before - 1 : null, gain: before > 0 ? total - before : null };
}
const SITES = ['https://kasdeck.com'];
const read = async (url, wait = 20000) => { const r = await fetch(url, { signal: AbortSignal.timeout(wait), credentials: 'omit' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const good = (x) => Number.isFinite(x) && x >= 0;
// Prices are only for showing. Nothing here has any say in what gets signed.
export async function prices(address) {
  try {
    const d = await Promise.any(SITES.map((s) => read(`${s}/api/worth/${encodeURIComponent(address)}`))); if (!good(d.usd) || !good(d.kas)) throw new Error('unreadable');
    return { usd: d.usd, kas: d.kas, line: (Array.isArray(d.line) ? d.line : []).filter((x) => good(x?.[0]) && x[1] > 0).slice(-200), coins: (d.coins || []).filter((c) => good(c.amount) && good(c.price)).slice(0, 200), moves: (d.moves || []).slice(0, 25), at: Date.now() };
  } catch { return { usd: (await read('https://api.kaspa.org/info/price')).price, line: [], coins: [], moves: [], at: Date.now(), plain: true }; }
}
// The price of a coin right now, from kascov.io. This is asked apart from Kasdeck, so a hacked Kasdeck page cannot change the answer.
// What a coin calls itself. Anyone can copy a name, so the coin's ID is always shown next to it.
export const nameNow = async (id) => { const t = (await read(`https://kascov.io/data/mainnet/token/${id}.json`, 8000)).token, tidy = (s) => String(s ?? '').replace(/[^\p{L}\p{N}\p{P}\p{S} ]/gu, '').trim().slice(0, 24); return tidy(t.listed_ticker || t.claimed_ticker); };
export const priceNow = async (id) => (await read(`https://kascov.io/data/mainnet/token/${id}.json`, 4000)).market;
