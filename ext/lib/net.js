// Balance and sending, over the public Kaspa network service.
import { scriptOf } from './keys.js';
import { readTx, signTx } from './tx.js';
const NODE = 'https://api.kaspa.org', DUST = 20_000_000n, MOST = 80, MAXFEE = 100_000_000n;
async function call(path, body) {
  let r; try { r = await fetch(NODE + path, { signal: AbortSignal.timeout(20000), credentials: 'omit', ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }) }); } catch { throw new Error('No reply from the Kaspa network. Try again.'); }
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) throw new Error(r.status === 429 ? 'The Kaspa network service is busy. Try again in a minute.' : 'The Kaspa network said no. ' + String(j?.error || j?.detail || '').slice(0, 140));
  return j;
}
export const balance = async (a) => BigInt((await call(`/addresses/${encodeURIComponent(a)}/balance`)).balance ?? 0);
export const coins = async (a, script) => (await call(`/addresses/${encodeURIComponent(a)}/utxos`)).map((x) => ({ txid: x.outpoint.transactionId, index: x.outpoint.index ?? 0, amount: BigInt(x.utxoEntry.amount), spk: x.utxoEntry.scriptPublicKey?.scriptPublicKey, cb: !!x.utxoEntry.isCoinbase, cov: x.utxoEntry.covenantId }))
  .filter((c) => c.spk === script && !c.cb && !c.cov).sort((p, q) => (p.amount < q.amount ? 1 : p.amount > q.amount ? -1 : 0));
export const rate = async () => { try { return Math.min(1000, Math.max(100, Math.ceil((await call('/info/fee-estimate')).priorityBucket?.feerate || 100))); } catch { return 100; } };

// How heavy a plain payment is, which sets its fee.
export function weight(ins, outs) {
  const len = (s) => s.length / 2, size = 2 + 8 + 8 + 8 + 20 + 8 + 32 + 8 + ins.length * (36 + 8 + 66 + 8 + 1) + outs.reduce((n, o) => n + 8 + 2 + 8 + len(o.spk), 0);
  const compute = size + 10 * outs.reduce((n, o) => n + 2 + len(o.spk), 0) + 1000 * ins.length, C = 10n ** 12n;
  const o = outs.reduce((n, x) => n + C / x.amount, 0n), total = ins.reduce((n, x) => n + x.amount, 0n), relaxed = outs.length === 1 || ins.length === 1 || (outs.length === 2 && ins.length === 2);
  const i = relaxed ? ins.reduce((n, x) => n + C / x.amount, 0n) : BigInt(ins.length) * (C / (total / BigInt(ins.length)));
  return Math.max(compute, size * 4, Number(o > i ? o - i : 0n));
}
// Plans a payment. amount null means everything.
export function plan(list, to, amount, change, per) {
  const spk = scriptOf(to); if (!spk) throw new Error('That is not a valid Kaspa address.');
  if (amount !== null && amount < DUST) throw new Error('The smallest payment is 0.2 KAS.');
  const used = []; let have = 0n;
  for (const c of list.slice(0, MOST)) {
    used.push(c); have += c.amount; if (amount === null && used.length < Math.min(list.length, MOST)) continue;
    if (amount === null) { const fee = BigInt(weight(used, [{ spk, amount: have }]) * per); if (have - fee < DUST) break; return done([{ spk, amount: have - fee }], fee); }
    if (have < amount) continue;
    const exact = BigInt(weight(used, [{ spk, amount }]) * per);
    if (have - amount >= exact && have - amount <= exact + 1_000_000n) return done([{ spk, amount }], have - amount);
    let fee = exact; for (let k = 0; k < 6; k++) { const back = have - amount - fee; if (back < DUST) { fee = null; break; } const f = BigInt(weight(used, [{ spk, amount }, { spk: change, amount: back }]) * per); if (f <= fee && k) break; fee = f > fee ? f : fee; }
    if (fee !== null) return done([{ spk, amount }, { spk: change, amount: have - amount - fee }], fee);
  }
  throw new Error(amount === null ? 'There is not enough KAS here to send.' : have > amount ? 'That leaves too little behind for the network fee. Send a little less, or use Max.' : 'You do not have that much KAS.');
  function done(outs, fee) { if (fee > MAXFEE) throw new Error('The network fee is unusually high right now. Try again later.'); return { used, outs, fee, sends: outs[0].amount }; }
}
export function sign(p, sk) {
  const sub = '0'.repeat(40);
  const json = { version: 0, lockTime: '0', gas: '0', payload: '', subnetworkId: sub, inputs: p.used.map((c) => ({ transactionId: c.txid, index: c.index, sequence: '0', sigOpCount: 1, signatureScript: '', utxo: { amount: String(c.amount), scriptPublicKey: '0000' + c.spk } })), outputs: p.outs.map((o) => ({ value: String(o.amount), scriptPublicKey: '0000' + o.spk })) };
  return signTx(readTx(JSON.stringify(json)), p.used.map((_, i) => i), sk);
}
export const body = (t) => ({ transaction: { version: 0, lockTime: 0, subnetworkId: t.subnetworkId, gas: 0, payload: '', inputs: t.inputs.map((x) => ({ previousOutpoint: { transactionId: x.transactionId, index: x.index }, signatureScript: x.signatureScript, sequence: 0, sigOpCount: 1 })), outputs: t.outputs.map((o) => ({ amount: Number(o.value), scriptPublicKey: { version: 0, scriptPublicKey: o.scriptPublicKey.slice(4) } })) }, allowOrphan: false });
export const send = async (t) => (await call('/transactions', body(t))).transactionId;
