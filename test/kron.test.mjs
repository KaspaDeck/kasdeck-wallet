import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { hashHex, hex, le } from '../ext/lib/bytes.js';
import { readTx, sighash } from '../ext/lib/tx.js';
import { look as reads, auto } from '../ext/lib/policy.js';
// These tests are about the rules alone. The questions to the network are tested in facts.test.mjs.
const look = (...a) => ({ ...reads(...a), checked: true });
import { lastPush, pieces, print } from '../ext/lib/script.js';
const dir = new URL('./samples/', import.meta.url), S = Object.fromEntries(readdirSync(dir).filter((f) => f.startsWith('kron-')).map((f) => [f.slice(5, -8), JSON.parse(gunzipSync(readFileSync(new URL(f, dir))))]));
const ON = { from: 0, until: Infinity, perTrade: 100, budget: 500, sells: true, used: '0', count: 0 }, HIS = '11'.repeat(32), his = '000020' + HIS + 'ac', read = (t) => readTx(JSON.stringify(t)), lk = (r) => '0000aa20' + hashHex(r) + '87', copy = (n) => structuredClone(S[n].tx);
const refuse = (t, n, list = S[n].signInputs, pk = S[n].pk) => { const r = look(read(t), list, pk); assert.ok(!r.proven, 'should have been refused'); assert.ok(!auto(r, ON).yes); return r.why; };
const push = (h) => { const n = h.length / 2; return n < 76 ? hex([n]) + h : '4e' + hex(le(n, 4)) + h; };
const reprogram = (x, f) => { const old = lastPush(x.signatureScript), now = f(old); x.signatureScript = x.signatureScript.slice(0, x.signatureScript.lastIndexOf(old)); x.signatureScript = x.signatureScript.slice(0, -((old.length / 2 < 65536 ? 3 : 5) * 2)) + push(now); x.utxo.scriptPublicKey = lk(now); assert.equal(lastPush(x.signatureScript), now); return now; };

test('genuine direct KRON trades are recognised', () => {
  assert.ok(Object.keys(S).length >= 6);
  for (const [n, s] of Object.entries(S)) { const t0 = performance.now(), r = look(read(s.tx), s.signInputs, s.pk), ms = performance.now() - t0; assert.equal(r.why, '', n); assert.equal(r.kind, s.side, n); assert.equal(r.minOut, BigInt(s.minOut), n); if (s.side === 'buy') assert.equal(r.kas, BigInt(s.debit)); assert.ok(auto(r, ON).yes, n); console.log(n, 'checked in', Math.round(ms), 'ms'); }
});
test('the signature covers what the official toolkit says', async () => {
  const V = new URL('./vendor/kron/', import.meta.url), w = await import(new URL('kaspa.js', V)); w.initSync({ module: gunzipSync(readFileSync(new URL('kaspa.wasm.gz', V))) });
  const { schnorr, unhex } = await import('../ext/lib/bytes.js'), sk = '07'.repeat(32), pk = schnorr.getPublicKey(unhex(sk));
  for (const s of Object.values(S)) { const T = w.Transaction.deserializeFromSafeJSON(JSON.stringify(s.tx)); for (const i of s.signInputs) assert.ok(schnorr.verify(unhex(w.createInputSignature(T, i, new w.PrivateKey(sk)).slice(-130, -2)), sighash(read(s.tx), i), pk)); }
});
test('attacks on direct trades are refused', () => {
  let count = 0; const no = (...a) => { assert.ok(refuse(...a)); count++; };
  for (const n of Object.keys(S)) {
    const base = S[n].tx, own = '000020' + S[n].pk + 'ac', small = (o) => !o.covenant && o.scriptPublicKey !== own;
    for (let i = 0; i < base.outputs.length; i++) if (!small(base.outputs[i])) { const t = copy(n); t.outputs[i].scriptPublicKey = his; if (base.outputs[i].covenant) delete t.outputs[i].covenant; no(t, n); if (base.outputs[i].covenant) { const u = copy(n); u.outputs[i].scriptPublicKey = lk('51'); no(u, n); const v = copy(n); v.outputs[i].covenant.covenantId = HIS; no(v, n); const w = copy(n); w.outputs.splice(i, 1); no(w, n); } }
    let t = copy(n); const me = t.outputs.findLastIndex((o) => o.scriptPublicKey === own); if (me >= 0) { t.outputs[me].value = String(BigInt(t.outputs[me].value) - 300000000n); t.outputs.push({ value: '300000000', scriptPublicKey: his, covenant: null }); no(t, n); }
    if (me >= 0) { t = copy(n); t.outputs[me].value = String(BigInt(t.outputs[me].value) - 1000n); t.outputs.push({ value: '1000', scriptPublicKey: his, covenant: null }); no(t, n); } // a tiny skim
    t = copy(n); t.outputs.find(small).scriptPublicKey = his; no(t, n);                                             // a fee sent to a stranger
    t = copy(n); t.outputs.push({ value: '1000', scriptPublicKey: lk('51'), covenant: null }); no(t, n);
    t = copy(n); reprogram(t.inputs[0], (c) => c.slice(0, -2) + (c.endsWith('51') ? '52' : '51')); no(t, n);                                   // altered program
    t = copy(n); reprogram(t.inputs[1], (c) => c.slice(0, -2) + (c.endsWith('51') ? '52' : '51')); no(t, n);                                   // altered token
    t = copy(n); reprogram(t.inputs[1], (c) => c.replace(/^20[0-9a-f]{64}/, '20' + HIS)); no(t, n);                // stock owned by a stranger
    t = copy(n); reprogram(t.inputs[1], (c) => c.slice(0, 86) + '80' + c.slice(88)); no(t, n);                       // stock written as a number below zero
    t = copy(n); t.inputs[0].signatureScript = '51'; no(t, n); t = copy(n); t.lockTime = '9'; no(t, n); t = copy(n); t.payload = 'ff'; no(t, n);
    t = copy(n); t.outputs[0].value = String(BigInt(t.outputs[0].value) - 200000000n); no(t, n);                   // KAS burned instead of traded
    t = copy(n); t.inputs.push({ ...structuredClone(t.inputs.find((x) => x.utxo.scriptPublicKey === own)), index: 77 }); no(t, n); // an input nobody signed for
    no(S[n].tx, n, S[n].signInputs, HIS); no(S[n].tx, n, [...S[n].signInputs, 0]);
    // Even a program whose rules were changed at both ends is noticed, because its code no longer matches KRON's.
    t = copy(n); const evil = reprogram(t.inputs[0], (c) => { const p = pieces(c).find((x) => x.op >= 0x51 && x.op <= 0x60 && x.at > 1000); return c.slice(0, p.at - 2) + (p.op === 0x51 ? '52' : '51') + c.slice(p.at); }); t.outputs[0].scriptPublicKey = lk(evil); no(t, n);
  }
  console.log(count, 'attacks refused');
});
test('fingerprints ignore only numbers and owners', () => {
  const c = lastPush(S['curve-buy'].tx.inputs[0].signatureScript), p = print(c); assert.ok(p); const deep = pieces(c).findIndex((x) => x.d.length > 20000); assert.ok(deep > 0, 'the pool program sits inside');
  const at = pieces(c)[deep].at + 100; assert.notEqual(print(c.slice(0, at) + (c.substr(at, 2) === '51' ? '52' : '51') + c.slice(at + 2)), p); assert.equal(print('4c'), ''); assert.equal(lastPush('4e'), '');
});
