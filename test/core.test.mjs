import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { keysOf, goodPhrase, newPhrase, scriptOf, toAddress } from '../ext/lib/keys.js';
import { mnemonicToSeedSync, entropyToMnemonic } from '../ext/vendor/scure-bip39/index.js';
import { wordlist } from '../ext/vendor/scure-bip39/wordlists/english.js';
import { hex, unhex, schnorr, hash, hashHex, text } from '../ext/lib/bytes.js';
import { readTx, sighash, signTx, signText } from '../ext/lib/tx.js';
import { look as reads, auto, terms, newRun, running, fairSell } from '../ext/lib/policy.js';
// These tests are about the rules alone. The questions to the network are tested in facts.test.mjs.
const look = (...a) => ({ ...reads(...a), checked: true });
import { seal, open } from '../ext/lib/vault.js';
import { plan, sign, weight } from '../ext/lib/net.js';
import { l1 } from './vendor/braid.js';
const V = new URL('./vendor/kron/', import.meta.url), w = await import(new URL('kaspa.js', V));
w.initSync({ module: gunzipSync(readFileSync(new URL('kaspa.wasm.gz', V))) });
const load = (n) => JSON.parse(readFileSync(new URL(`./samples/${n}.json`, import.meta.url))), S = { buy: load('buy'), sell: load('sell'), buykr: load('buykr') };
const PK = 'b4f47d2fd2f8bc8106dd50b9b74fd219f2e0520bb95c196d69883d8da125913a', OTHER = '11'.repeat(32), read = (t) => readTx(JSON.stringify(t));
const ON = { from: 0, until: Infinity, perTrade: 100, budget: 500, sells: true, used: '0', count: 0 };

test('phrases follow the BIP39 standard', () => {
  const ph = 'abandon '.repeat(23) + 'art'; assert.equal(entropyToMnemonic(new Uint8Array(32), wordlist), ph);
  assert.equal(hex(mnemonicToSeedSync(ph, 'TREZOR')), 'bda85446c68413707090a52022edd26a1c9462295029f2e60cd7c4f2bbd3097170af7a4d73245cafa9c3cca8d561a7c3de6f5d4a10be8ed2a5e608d68f92fcc8');
  const many = new Set(Array.from({ length: 300 }, newPhrase)); assert.equal(many.size, 300);
  for (const p of many) assert.ok(goodPhrase(p) && p.split(' ').length === 24);
  assert.ok(!goodPhrase('abandon '.repeat(24)) && !goodPhrase('hello') && !goodPhrase(''));
});
test('keys and addresses match the official Kaspa toolkit', () => {
  for (let i = 0; i < 25; i++) {
    const p = newPhrase(), k = keysOf(p), x = new w.XPrv(new w.Mnemonic(p).toSeed()).derivePath("m/44'/111111'/0'/0/0").toPrivateKey();
    assert.equal(k.sk, x.toString()); assert.equal(k.address, x.toKeypair().toAddress('mainnet').toString()); assert.equal(scriptOf(k.address), '20' + k.pk + 'ac');
  }
  const a = toAddress(unhex(PK)); assert.equal(a, 'kaspa:qz60glf06tuteqgxm4gtnd606gvl9czjpwu4cxtddxyrmrdpykgn5avljl666');
  for (let i = 6; i < a.length; i++) assert.equal(scriptOf(a.slice(0, i) + (a[i] === 'q' ? 'p' : 'q') + a.slice(i + 1)), null);
});
test('what gets signed is exactly what Braid expects', () => {
  for (const s of Object.values(S)) for (const i of s.signInputs) assert.equal(hex(sighash(read(s.tx), i)), s.sighashes[i]);
  const k = keysOf(newPhrase()), t = read(S.buy.tx), out = signTx(t, [0], k.sk), m = /^41([0-9a-f]{128})01$/.exec(out.inputs[0].signatureScript);
  assert.ok(schnorr.verify(unhex(m[1]), sighash(t, 0), unhex(k.pk))); assert.equal(l1.sigsOf(out.inputs[0].signatureScript).length, 1);
  assert.ok(schnorr.verify(unhex(signText('hi', k.sk)), hash(text('hi'), 'PersonalMessageSigningHash'), unhex(k.pk)));
  assert.ok(w.verifyMessage({ message: 'hi', signature: signText('hi', k.sk), publicKey: k.pk }));
});
test('genuine trades are recognised', () => {
  for (const n of ['buy', 'buykr', 'sell']) { const r = look(read(S[n].tx), S[n].signInputs, PK); assert.equal(r.why, ''); assert.ok(r.proven, n); assert.equal(r.kas, BigInt(S[n].debit)); assert.equal(r.kind, n === 'sell' ? 'sell' : 'buy'); assert.ok(auto(r, ON).yes, n); }
});
// Rebuild a deposit with changed terms, the way an attacker who controls the website could.
function forge(n, change) {
  const tx = structuredClone(S[n].tx), p = tx.payload, at = 12 + 64 + 128; let state = p.slice(at, -8);
  const old = l1.p2sh('6b' + state + SUFFIX); state = change(state); const b = p.slice(0, at) + state; tx.payload = b + hashHex(b).slice(0, 8);
  tx.outputs.find((o) => o.scriptPublicKey === '0000' + old).scriptPublicKey = '0000' + l1.p2sh('6b' + state + SUFFIX); return tx;
}
const { SUFFIX } = await import('../ext/lib/router.js');
const refuse = (tx, list = [0], pk = PK) => { const r = look(read(tx), list, pk); assert.ok(!r.proven, 'should have been refused'); assert.ok(!auto(r, ON).yes); return r.why; };
test('attacks never get signed without asking', () => {
  const mine = '0000' + '20' + PK + 'ac', his = '0000' + '20' + OTHER + 'ac', put = (s, i, v) => s.slice(0, i) + v + s.slice(i + v.length);
  const b = () => structuredClone(S.buy.tx), why = [];
  why.push(refuse(forge('buy', (s) => put(s, 2, OTHER))));                       // tokens to the thief
  why.push(refuse(forge('buy', (s) => put(s, 68, OTHER))));                      // refund to the thief
  let t = b(); t.payload = ''; why.push(refuse(t));                              // no terms
  t = b(); t.outputs[0].scriptPublicKey = his; why.push(refuse(t));              // straight to the thief
  t = b(); t.outputs[1].scriptPublicKey = his; why.push(refuse(t));              // change to the thief
  t = b(); t.outputs[1].value = String(BigInt(t.outputs[1].value) - 50000000n); why.push(refuse(t)); // money burned as fee
  t = b(); t.outputs.push({ value: '1000', scriptPublicKey: his }); why.push(refuse(t));             // extra payment
  t = b(); t.outputs.push(structuredClone(t.outputs[0])); why.push(refuse(t));   // paid twice
  t = b(); t.inputs.push(structuredClone(S.sell.tx.inputs[0])); why.push(refuse(t));                 // a token slipped into a buy
  t = b(); t.inputs.push({ ...structuredClone(t.inputs[0]), index: 9 }); why.push(refuse(t));        // input not covered
  t = b(); t.payload = t.payload.slice(0, -2) + '00'; why.push(refuse(t));
  t = b(); t.lockTime = '5'; why.push(refuse(t));
  const off = (k) => { let n = 0; for (const [f, z] of [['recipient', 32], ['refund', 32], ['outKind', 8], ['outId', 32], ['outTpl', 32], ['outPre', 8], ['outSuf', 8], ['minOut', 8], ['inKind', 8], ['inId', 32], ['inTpl', 32], ['inPre', 8], ['inSuf', 8], ['inAmount', 8], ['feePk', 32], ['fee', 8], ['braidFee', 8]]) { if (f === k) return n + 2; n += 2 + z * 2; } };
  why.push(refuse(forge('buy', (s) => put(s, off('feePk'), OTHER))));            // fee redirected
  why.push(refuse(forge('buy', (s) => put(s, off('fee'), '00ca9a3b00000000')))); // 10 KAS fee
  why.push(refuse(forge('buy', (s) => put(s, off('braidFee'), '00ca9a3b00000000'))));
  why.push(refuse(forge('buy', (s) => put(s, off('minOut'), '0'.repeat(16)))));  // guarantees nothing
  why.push(refuse(forge('buy', (s) => put(s, off('outTpl'), OTHER))));           // unknown contract
  why.push(refuse(S.buy.tx, [0], OTHER));                                        // another wallet's trade
  const l = S.sell.signInputs, c = () => structuredClone(S.sell.tx);
  for (let i = 0; i < c().outputs.length; i++) { t = c(); t.outputs[i].scriptPublicKey = his; why.push(refuse(t, l)); } // every output of a sell redirected
  t = c(); t.outputs.splice(t.outputs.findIndex((o, i) => i && o.covenant), 1); why.push(refuse(t, l));                 // leftover tokens dropped
  t = c(); const s0 = t.inputs[0].signatureScript; t.inputs[0].signatureScript = s0.slice(0, -40) + '00'.repeat(20); why.push(refuse(t, l));
  why.push(refuse(forge('sell', (s) => put(s, 2, OTHER)), l));
  for (const k of ['outKind', 'outPre', 'outSuf', 'minOut', 'inKind', 'inPre', 'inSuf', 'inAmount', 'fee', 'braidFee']) for (const v of ['0100000000000080', '00000000000000ff', 'ffffffffffffffff']) { why.push(refuse(forge('buy', (s) => put(s, off(k), v)))); why.push(refuse(forge('sell', (s) => put(s, off(k), v)), l)); } // numbers below zero
  assert.ok(why.every(Boolean)); console.log(why.length + ' attacks refused');
});
test('a session holds to its limits', () => {
  const r = look(read(S.buy.tx), S.buy.signInputs, PK), now = Date.now(), k = (n) => String(BigInt(n) * 100000000n), R = (x) => ({ ...newRun({ perTrade: 100, budget: 500, mins: 60, sells: true }, now), ...x }), no = (run, at = now) => { const a = auto(r, run, at); assert.ok(!a.yes); assert.ok(a.why); };
  assert.ok(auto(r, R(), now).yes); no(null); no(undefined); no(R(), now + 3600_000); assert.ok(auto(r, R(), now + 3599_000).yes); no(R(), now - 3600_000); // over, or the clock was turned back
  no(R({ perTrade: 24 })); assert.ok(auto(r, R({ used: k(475) }), now).yes); no(R({ used: k(476) })); no(R({ budget: 24 }));
  const sell = look(read(S.sell.tx), S.sell.signInputs, PK); assert.ok(auto(sell, R(), now).yes); assert.ok(!auto(sell, R({ sells: false }), now).yes); assert.ok(!auto({ ...r, proven: false, why: 'x' }, R(), now).yes); assert.ok(!auto({ ...r, kind: 'swap' }, R(), now).yes);
  for (const bad of [{ perTrade: 0 }, { perTrade: -1 }, { perTrade: 'x' }, { budget: 1e9 }, { budget: NaN }, { mins: 61 }, { mins: 1e9 }, { mins: undefined }, { perTrade: 501 }]) assert.throws(() => newRun({ perTrade: 100, budget: 500, mins: 60, sells: true, ...bad }));
  assert.equal(newRun({ perTrade: 1, budget: 2, mins: 15, sells: 'yes' }).sells, false); assert.ok(running(R(), now) && !running(null));
});
test('sells far below the price ask', () => {
  const seen = { coin: { id: 'a', raw: 1000n }, minOut: 100000n, kas: -5n }, at = (p) => ({ spot_num_sompi: p * 10, spot_den: 10 });
  assert.ok(fairSell(seen, at(100)).yes); assert.ok(fairSell(seen, at(142)).yes); assert.match(fairSell(seen, at(200)).why, /50% less/); assert.ok(!fairSell(seen, at(100000)).yes);
  for (const bad of [null, undefined, {}, 'x', at(0), at(-1), { spot_num_sompi: 1, spot_den: 0 }, { spot_num_sompi: 'x', spot_den: 1 }]) assert.ok(!fairSell(seen, bad).yes); assert.ok(!fairSell({ minOut: 5n }, at(1)).yes); assert.ok(!fairSell({ ...seen, kas: undefined }, at(100)).yes);
  assert.ok(fairSell({ ...seen, kas: 30000n }, at(100)).yes); assert.match(fairSell({ ...seen, kas: 30100n }, at(100)).why, /After costs/); assert.match(fairSell({ ...seen, kas: 900000n }, at(100)).why, /100% less/); // what the sale costs counts too
});
test('the locked box opens only with its password', async () => {
  const v = await seal('secret words', 'correct horse'); assert.ok(!JSON.stringify(v).includes('secret')); assert.equal(await open(v, 'correct horse'), 'secret words');
  await assert.rejects(open(v, 'wrong'), /Wrong password/); await assert.rejects(open({ ...v, box: v.box.slice(0, -2) + (v.box.endsWith('00') ? '01' : '00') }, 'correct horse'), /Wrong password/);
});
test('sending: amounts add up, fee and signature match the official toolkit', () => {
  const k = keysOf(newPhrase()), to = toAddress(unhex(PK)), spk = '20' + k.pk + 'ac', coin = (n, i) => ({ txid: 'ab'.repeat(32), index: i, amount: BigInt(Math.round(n * 1e8)), spk });
  for (const [list, amt] of [[[coin(50, 0)], 10], [[coin(5, 0), coin(5, 1), coin(5, 2)], 12], [[coin(50, 0)], null], [[coin(9, 0), coin(2, 1)], null], [[coin(1.3, 0)], 1], [[coin(30, 0), coin(30, 1)], 45]]) {
    const p = plan(list, to, amt === null ? null : BigInt(amt * 1e8), spk, 100), t = sign(p, k.sk), a = (x) => x.reduce((n, y) => n + y.amount, 0n);
    assert.equal(a(p.used), a(p.outs) + p.fee); if (amt !== null) assert.equal(p.sends, BigInt(amt * 1e8)); assert.ok(p.outs.length === 1 || p.outs[1].spk === spk);
    const wt = new w.Transaction({ version: 0, lockTime: 0n, gas: 0n, payload: '', subnetworkId: '0'.repeat(40), inputs: t.inputs.map((x) => ({ previousOutpoint: { transactionId: x.transactionId, index: x.index }, signatureScript: '', sequence: 0n, sigOpCount: 1, utxo: { address: new w.Address(k.address), outpoint: { transactionId: x.transactionId, index: x.index }, amount: BigInt(x.utxo.amount), scriptPublicKey: new w.ScriptPublicKey(0, x.utxo.scriptPublicKey.slice(4)), blockDaaScore: 0n, isCoinbase: false } })), outputs: t.outputs.map((o) => ({ value: BigInt(o.value), scriptPublicKey: new w.ScriptPublicKey(0, o.scriptPublicKey.slice(4)) })) });
    const mass = Number(w.calculateTransactionMass('mainnet', wt)), ours = weight(p.used, p.outs); assert.ok(ours >= mass && ours <= mass + 5, `${ours} vs ${mass}`); console.log('fee', Number(p.fee) / 1e8, 'weight', ours, 'toolkit', mass);
    for (const [i, x] of t.inputs.entries()) { const theirs = w.createInputSignature(wt, i, new w.PrivateKey(k.sk)); assert.equal(theirs.length, x.signatureScript.length); // same hash: their signature must verify against ours
      const sg = theirs.slice(-130, -2); assert.ok(schnorr.verify(unhex(sg), sighash(readTx(JSON.stringify(t)), i), unhex(k.pk))); }
  }
  for (const [list, amt, dest] of [[[coin(5, 0)], 6, to], [[coin(5, 0)], 4.95, to], [[coin(5, 0)], 0.1, to], [[coin(5, 0)], 1, to.slice(0, -1) + 'q'], [[], 1, to], [[], null, to]]) assert.throws(() => plan(list, dest, amt === null ? null : BigInt(Math.round(amt * 1e8)), spk, 100));
});
test('worth and 24 hour change', async () => {
  const { worth } = await import('../ext/lib/worth.js'), near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
  let w = worth({ kas: 100, usd: 0.03, line: [[0, 0.02], [1, 0.03]], coins: [] }); near(w.total, 3); near(w.move, 0.5); near(w.gain, 1); near(w.kasMove, 0.5);
  w = worth({ kas: 100, usd: 0.02, line: [[0, 0.02]], coins: [{ ticker: 'A', amount: 10, price: 15, change: 0.5 }, { ticker: 'B', amount: 0, price: 9 }] }); near(w.total, 5); near(w.move, 0.25); assert.equal(w.coins.length, 1);
  w = worth({ kas: 0, usd: 0.02, line: [[0, 0.02]] }); assert.equal(w.total, 0); assert.equal(w.move, null); w = worth({ kas: 5, usd: 0.02 }); assert.equal(w.move, null); near(w.total, 0.1);
});
