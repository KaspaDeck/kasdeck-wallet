// Sells on KaspaRocket, KForge, KasForge and Kasseal: genuine ones need no click, changed ones always ask.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { readTx, sighash } from '../ext/lib/tx.js';
import { look as reads, auto, terms } from '../ext/lib/policy.js';
// These tests are about the rules alone. The questions to the network are tested in facts.test.mjs.
const look = (...a) => ({ ...reads(...a), checked: true });
import { SUFFIX } from '../ext/lib/router.js';
import { hex, hashHex } from '../ext/lib/bytes.js';
const NAMES = ['sell-kr', 'sell-kr-2', 'sell-kf', 'sell-kf-2', 'sell-ref', 'sell-ref-2'].filter((n) => existsSync(new URL(`./samples/${n}.json.gz`, import.meta.url)));
const S = NAMES.map((n) => ({ n, ...JSON.parse(gunzipSync(readFileSync(new URL(`./samples/${n}.json.gz`, import.meta.url)))) }));
const ON = { from: 0, until: Infinity, perTrade: 100, budget: 500, sells: true, used: '0', count: 0 }, THIEF = '11'.repeat(32), HIS = '0000' + '20' + THIEF + 'ac';
const read = (t) => readTx(JSON.stringify(t)), told = (s) => s.redeems.inputs.map((x) => x.redeem), put = (s, i, v) => s.slice(0, i) + v + s.slice(i + v.length), lock = (r) => 'aa20' + hashHex(r) + '87';

test('genuine sells go through without a click, only when selling is switched on', () => {
  assert.ok(S.some((s) => s.venue === 'kasparocket') && S.some((s) => s.venue === 'kforge') && S.some((s) => s.venue === 'kasseal'));
  for (const s of S) {
    const r = look(read(s.tx), s.signInputs, s.pk, told(s)); assert.equal(r.why, '', s.n); assert.equal(r.kind, 'sell'); assert.equal(r.kas, BigInt(s.debit)); assert.ok(auto(r, ON).yes); assert.ok(!auto(r, { ...ON, sells: false }).yes);
    for (const i of s.signInputs) assert.equal(hex(sighash(read(s.tx), i)), s.sighashes[i]);
  }
});
test('changed sells always ask', () => {
  let n = 0;
  for (const s of S) {
    const T = told(s), c = () => structuredClone(s.tx), no = (t, notes = T, list = s.signInputs, pk = s.pk) => { let r; try { r = look(read(t), list, pk, notes); } catch { n++; return; } assert.ok(!r.proven && !auto(r, ON).yes, s.n + ' should have been refused'); assert.ok(r.why); n++; };
    // what the website says about the coins
    for (const bad of [0, null, [], 'x', {}, [1, null, {}], T.map((x) => x.slice(2)), T.map((x) => x.slice(0, -2)), T.map((x) => x + '00'), T.map((x) => put(x, 70, 'ff')), T.map((x) => put(x, 88, THIEF)), ['ab'.repeat(30_000)]]) no(c(), bad);
    // every output redirected, enlarged, shrunk or removed
    for (let i = 0; i < c().outputs.length; i++) {
      let t = c(); t.outputs[i].scriptPublicKey = HIS; no(t); t = c(); t.outputs[i].value = String(BigInt(t.outputs[i].value) + 30_000_000n); no(t); t = c(); t.outputs[i].value = '1000'; no(t); t = c(); t.outputs.splice(i, 1); no(t);
      if (c().outputs[i].covenant) { t = c(); t.outputs[i].covenant.covenantId = THIEF; no(t); t = c(); t.outputs[i].covenant.authorizingInput = s.tx.inputs.length - 1; no(t); }
    }
    // coins sent to a thief in the coin's own format
    const mine = T[0], his = put(mine, 88, THIEF), t0 = c(), k = t0.outputs.findIndex((o) => o.covenant); t0.outputs.push({ ...structuredClone(t0.outputs[k]), scriptPublicKey: '0000' + lock(his) }); no(t0); for (let i = 0; i < s.tx.outputs.length; i++) if (s.tx.outputs[i].covenant) { const t = c(); t.outputs[i].scriptPublicKey = '0000' + lock(his); no(t); }
    // an input whose coins belong to somebody else, use another program, or carry an unknown mark
    const at = s.redeems.inputs[0].idx; for (const r of [his, put(mine, 154, '03'), put(mine, 158, '04'), put(mine, 158, '01').slice(0, -2) + '00', put(mine, 4, '00'), put(mine, 228, THIEF), put(mine, 300, 'ffff')]) { const t = c(); t.inputs[at].utxo.scriptPublicKey = '0000' + lock(r); no(t, [r, ...T.slice(1)]); }
    { const t = c(); t.inputs.push(structuredClone(t.inputs[0])); t.inputs.at(-1).index = 9; no(t); } no(c(), T, s.signInputs.slice(1)); no(c(), T, s.signInputs, THIEF);
    // the terms of the sale rewritten by whoever controls the website
    const p = s.tx.payload, from = 12 + 64 + 128, state = p.slice(from, -8), forge = (f) => { const t = c(), was = lock('6b' + state + SUFFIX), now = f(state), b = p.slice(0, from) + now; t.payload = b + hashHex(b).slice(0, 8); const o = t.outputs.find((x) => x.scriptPublicKey === '0000' + was); o.scriptPublicKey = '0000' + lock('6b' + now + SUFFIX);
      // the coins follow the new terms too, as a clever thief would do
      const note = t.outputs.find((x) => x.scriptPublicKey === '0000' + lock(s.redeems.note)); note.scriptPublicKey = '0000' + lock(put(s.redeems.note, 88, hashHex('6b' + now + SUFFIX))); return t; };
    assert.ok(look(read(forge((x) => x)), s.signInputs, s.pk, T).proven); // the same terms rebuilt are still fine
    const W = [32, 32, 8, 32, 32, 8, 8, 8, 8, 32, 32, 8, 8, 8, 32, 8, 8, 8, 8, 32, 8], off = (i) => W.slice(0, i).reduce((a, b) => a + 2 + b * 2, 2);
    for (const [i, v] of [[0, THIEF], [1, THIEF], [7, '00'.repeat(8)], [7, '01' + '00'.repeat(7)], [8, '02' + '00'.repeat(7)], [9, THIEF], [10, THIEF], [11, '00'.repeat(8)], [12, '00'.repeat(8)], [13, '01' + '00'.repeat(7)], [13, '00'.repeat(8)], [14, THIEF], [15, 'ff'.repeat(6) + '0000'], [16, 'ff'.repeat(6) + '0000']]) no(forge((x) => put(x, off(i), v)));
    // a number below zero in any field: Kaspa reads the last bit as a minus sign, so a guaranteed amount written like this guarantees nothing
    for (let i = 0; i < W.length; i++) if (W[i] === 8) for (const v of ['0100000000000080', '00000000000000ff', 'ffffffffffffffff', '0000000000000080']) no(forge((x) => put(x, off(i), v)));
    assert.ok(terms(read(s.tx)));
  }
  console.log(n + ' changed sells refused'); assert.ok(n > 150);
});
