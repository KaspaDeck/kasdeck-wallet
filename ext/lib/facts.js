// Checks what a website claimed about a trade against the Kaspa network itself, not against Kasdeck.
import { unhex } from './bytes.js';
import { toAddress } from './keys.js';
const NODE = 'https://api.kaspa.org', nap = (ms) => new Promise((r) => setTimeout(r, ms));
const LATE = 24_000n; // Braid trades end within 20 minutes. Kaspa counts ten steps a second, so this is 40 minutes.
const read = async (path) => { const r = await fetch(NODE + path, { signal: AbortSignal.timeout(3000), credentials: 'omit' }); if (r.status === 404) return null; if (!r.ok) throw new Error(String(r.status)); return r.json(); };
const lie = () => { throw Object.assign(new Error('The website described the coins in this trade wrongly, so Kasdeck Wallet refused to sign it. Stop trading there and tell Kasdeck.'), { lie: true }); };

// One coin that goes into a trade. A coin of this wallet is looked up where it was made, which also says which token it is.
// The other coins belong to the market. They are only seconds old, so they are looked up in the live list instead.
async function one(c) {
  if (c.id) {
    const o = (await read(`/transactions/${c.txid}?inputs=false&outputs=true`))?.outputs?.find((x) => x.index === c.index); if (!o) return false;
    if (BigInt(o.amount) !== c.amount || o.script_public_key !== c.spk || o.covenant_id !== c.id) lie();
    return true;
  }
  const m = /^aa20([0-9a-f]{64})87$/.exec(c.spk); if (!m) return false;
  const u = (await read(`/addresses/${encodeURIComponent(toAddress(unhex(m[1]), 8))}/utxos`))?.find((x) => x.outpoint.transactionId === c.txid && (x.outpoint.index ?? 0) === c.index); if (!u) return false;
  if (BigInt(u.utxoEntry.amount) !== c.amount || u.utxoEntry.scriptPublicKey?.scriptPublicKey !== c.spk) lie();
  return true;
}
async function sure(c) {
  for (const from = Date.now(); Date.now() - from < 3500; await nap(700)) { try { if (await one(c)) return true; } catch (e) { if (e.lie) throw e; } }
  return false;
}
// The network's own clock, remembered for half an hour.
let clock = null;
async function now() {
  if (!clock || Math.abs(Date.now() - clock.at) > 1_800_000) { const n = BigInt((await read('/info/blockdag')).virtualDaaScore); clock = { n, at: Date.now() }; }
  return clock.n + BigInt(Math.max(0, Math.round((Date.now() - clock.at) / 100)));
}
// Returns '' when everything holds, or the reason to ask the person. Throws when the website was caught lying.
export async function facts(seen) {
  const [coins, time] = await Promise.all([Promise.all(seen.check.map(sure)), seen.deadline === null ? null : now().catch(() => 0n)]);
  if (coins.includes(false)) return 'The Kaspa network could not confirm the coins in this trade yet. If you just bought them, wait a few seconds.';
  if (time === 0n) return 'The Kaspa network did not answer, so this trade could not be checked.';
  if (time !== null && seen.deadline > time + LATE) return 'This trade could hold on to your money for a long time.';
  return '';
}
