// Reads a transaction strictly, works out exactly what a signature covers, and signs it.
import { hash, hex, join, le, schnorr, text, unhex } from './bytes.js';

const bad = (w) => { throw new Error('This transaction could not be read safely (' + w + '), so nothing was signed.'); };
const num = (x, w) => { const s = String(x ?? 0); if (!/^(0|[1-9]\d{0,19})$/.test(s)) bad(w); const v = BigInt(s); if (v >> 64n) bad(w); return v; };
const small = (x, max, w) => (Number.isInteger(x) && x >= 0 && x <= max ? x : bad(w));
const hx = (x, w, len) => (typeof x === 'string' && /^([0-9a-f]{2})*$/.test(x) && (!len || x.length === len) ? x : bad(w));
const script = (x, w) => { const s = hx(x, w); if (s.length < 6 || s.length > 20000) bad(w); return { v: parseInt(s.slice(2, 4) + s.slice(0, 2), 16), s: s.slice(4) }; };

export function readTx(json) {
  if (typeof json !== 'string' || json.length > 2_000_000) bad('size');
  let p; try { p = JSON.parse(json); } catch { bad('format'); }
  if (!p || typeof p !== 'object' || ![0, 1].includes(p.version)) bad('version');
  if (!Array.isArray(p.inputs) || !p.inputs.length || p.inputs.length > 200 || !Array.isArray(p.outputs) || !p.outputs.length || p.outputs.length > 200) bad('list');
  const ins = p.inputs.map((x) => { const u = x?.utxo || bad('input'), k = script(u.scriptPublicKey, 'input script');
    return { txid: hx(x.transactionId, 'input id', 64), index: small(x.index, 0xffffffff, 'index'), seq: num(x.sequence, 'sequence'), ops: small(x.sigOpCount ?? 0, 255, 'sigops'), sig: hx(x.signatureScript ?? '', 'input signature'), amount: num(u.amount, 'amount'), v: k.v, spk: k.s }; });
  const outs = p.outputs.map((o) => { const k = script(o?.scriptPublicKey, 'output script'), c = o.covenant ?? null;
    if (c && p.version === 0) bad('token output');
    return { amount: num(o.value, 'value'), v: k.v, spk: k.s, cov: c && { auth: small(c.authorizingInput, ins.length - 1, 'token input'), id: hx(c.covenantId, 'token id', 64) } }; });
  if (new Set(ins.map((x) => x.txid + x.index)).size !== ins.length) bad('coin used twice');
  return { version: p.version, ins, outs, lock: num(p.lockTime, 'lock time'), sub: hx(p.subnetworkId, 'network id', 40), gas: num(p.gas, 'gas'), payload: hx(p.payload ?? '', 'payload'), raw: p };
}

const H = (...parts) => hash(join(parts), 'TransactionSigningHash'), var8 = (s) => { const b = unhex(s); return join([le(b.length, 8), b]); };
export function sighash(tx, i) {
  const x = tx.ins[i], v1 = tx.version === 1;
  return H(le(tx.version, 2), H(...tx.ins.flatMap((a) => [unhex(a.txid), le(a.index, 4)])), H(...tx.ins.map((a) => le(a.seq, 8))), ...(v1 ? [] : [H(...tx.ins.map((a) => le(a.ops, 1)))]),
    unhex(x.txid), le(x.index, 4), le(x.v, 2), var8(x.spk), le(x.amount, 8), le(x.seq, 8), ...(v1 ? [] : [le(x.ops, 1)]),
    H(...tx.outs.flatMap((o) => [le(o.amount, 8), le(o.v, 2), var8(o.spk), ...(v1 ? [le(o.cov ? 1 : 0, 1), ...(o.cov ? [le(o.cov.auth, 2), unhex(o.cov.id)] : [])] : [])])),
    le(tx.lock, 8), unhex(tx.sub), le(tx.gas, 8), tx.payload || tx.sub !== '0'.repeat(40) ? H(var8(tx.payload)) : new Uint8Array(32), le(1, 1));
}
// Signs the listed inputs, always over the whole transaction (SIGHASH_ALL).
export function signTx(tx, list, sk) {
  const out = structuredClone(tx.raw), key = unhex(sk);
  for (const i of list) out.inputs[i].signatureScript = '41' + hex(schnorr.sign(sighash(tx, i), key)) + '01';
  key.fill(0); return out;
}
export const signText = (message, sk) => hex(schnorr.sign(hash(text(message), 'PersonalMessageSigningHash'), unhex(sk)));
