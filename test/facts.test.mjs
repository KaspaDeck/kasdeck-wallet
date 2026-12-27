import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { hashHex, hex, le } from '../ext/lib/bytes.js';
import { readTx, sighash } from '../ext/lib/tx.js';
import { look, auto, fairSell } from '../ext/lib/policy.js';
import { lastPush, lnum } from '../ext/lib/script.js';
import { toAddress } from '../ext/lib/keys.js';
import { facts } from '../ext/lib/facts.js';
// Trades whose coins the website describes. The network is played here, and tells the truth unless a test says otherwise.
const dir = new URL('./samples/', import.meta.url), S = Object.fromEntries(readdirSync(dir).map((f) => { const b = readFileSync(new URL(f, dir)); return [f.split('.')[0], JSON.parse(f.endsWith('.gz') ? gunzipSync(b) : b)]; }));
const ON = { from: 0, until: Infinity, perTrade: 100, budget: 500, sells: true, used: '0', count: 0 }, read = (t) => readTx(JSON.stringify(t)), told = (s) => s.redeems?.inputs.map((x) => x.redeem);
const PK = S.buy.pk || 'b4f47d2fd2f8bc8106dd50b9b74fd219f2e0520bb95c196d69883d8da125913a', see = (s, tx = s.tx) => look(read(tx), s.signInputs, s.pk || PK, told(s));
let world, asked, down;
// The samples were built within a few hours. The pretend clock stands ten minutes before the last one ends.
const daa = Object.values(S).map((s) => see(s).deadline).reduce((a, b) => (b > a ? b : a), 0n) - 6000n;
const truth = (s) => { const r = see(s), ids = new Map(r.check.map((c) => [c.txid + c.index, c.id])); world = read(s.tx).ins.map((x) => ({ ...x, id: ids.get(x.txid + x.index) || null })); };
globalThis.fetch = async (u) => {
  asked.push(u); if (down) throw new Error('down'); const p = new URL(u).pathname.split('/'), ok = (x) => ({ ok: !!x, status: x ? 200 : 404, json: async () => x });
  if (p[1] === 'info') return ok({ virtualDaaScore: String(daa) });
  if (p[1] === 'transactions') { const l = world.filter((x) => x.txid === p[2]); return ok(l.length && { outputs: l.map((x) => ({ index: x.index, amount: Number(x.amount), script_public_key: x.spk, covenant_id: x.id })) }); }
  const a = decodeURIComponent(p[2]); return ok(world.filter((x) => x.spk.startsWith('aa20') && toAddress(Uint8Array.from(Buffer.from(x.spk.slice(4, 68), 'hex')), 8) === a).map((x) => ({ outpoint: { transactionId: x.txid, index: x.index }, utxoEntry: { amount: String(x.amount), scriptPublicKey: { scriptPublicKey: x.spk } } })));
};
const reset = (s) => { truth(s); asked = []; down = false; };
const lies = async (s, tx) => assert.rejects(facts(see(s, tx)), (e) => e.lie === true);

test('genuine trades pass, and nothing is signed alone before they are checked', async () => {
  for (const [n, s] of Object.entries(S)) {
    reset(s); const r = see(s); assert.ok(r.proven, n); assert.ok(!auto(r, ON).yes, 'unchecked'); assert.equal(await facts(r), '', n); assert.ok(auto({ ...r, checked: true }, ON).yes, n);
    // Every coin the signature does not cover is on the list.
    read(s.tx).ins.forEach((x, i) => { if (!s.signInputs.includes(i)) assert.ok(r.check.some((c) => c.txid === x.txid && c.index === x.index), `${n} input ${i}`); });
    assert.ok(asked.every((u) => u.startsWith('https://api.kaspa.org/')));
  }
});
// Rewrites a program shown by the website, and the fingerprint that goes with it.
const push = (h) => { const n = h.length / 2; return n < 76 ? hex([n]) + h : '4e' + hex(le(n, 4)) + h; };
const retell = (x, f) => { const old = lastPush(x.signatureScript), now = f(old), at = x.signatureScript.lastIndexOf(old), n = old.length / 2, head = n < 76 ? 1 : x.signatureScript.slice(at - 10, at - 8) === '4e' ? 5 : x.signatureScript.slice(at - 6, at - 4) === '4d' ? 3 : 2; x.signatureScript = x.signatureScript.slice(0, at - head * 2) + push(now); x.utxo.scriptPublicKey = '0000aa20' + hashHex(now) + '87'; };
const n8 = (n) => hex(le(n, 8)), amountOf = (x) => lnum(lastPush(x.signatureScript).slice(72, 88)), setAmount = (x, n) => retell(x, (c) => c.slice(0, 72) + n8(n) + c.slice(88));
test('a page that hides how many coins are sold is caught', async () => {
  const s = S['kron-pool-sell'], a = see(s), t = structuredClone(s.tx), i = 2, real = amountOf(t.inputs[i]), stock = amountOf(t.inputs[1]), claimed = real - a.coin.raw + a.coin.raw / 100n, gap = real - claimed;
  setAmount(t.inputs[i], claimed); setAmount(t.inputs[1], stock + gap); retell(t.inputs[0], (c) => { const z = /08([0-9a-f]{16})08([0-9a-f]{16})20/.exec(c.slice(0, 400)); return c.slice(0, z.index + 20) + n8(stock + gap) + c.slice(z.index + 36); });
  const b = see(s, t);
  // The trap itself: it reads as a perfectly good sale of 1% of the coins, and one signature fits both stories.
  assert.ok(b.proven && b.coin.raw * 100n <= a.coin.raw); for (const k of s.signInputs) assert.equal(hex(sighash(read(s.tx), k)), hex(sighash(read(t), k)));
  const price = Number(a.minOut) / Number(a.coin.raw); assert.ok(fairSell({ ...b, minOut: a.minOut / 100n }, { spot_num_sompi: price, spot_den: 1 }).yes);
  reset(s); assert.ok(!auto(b, ON).yes); await lies(s, t);
});
test('every other false story about a coin is caught or asked about', async () => {
  let count = 0;
  for (const n of Object.keys(S).filter((x) => x.startsWith('kron-') || x.startsWith('sell'))) {
    const s = S[n], r = see(s); if (!r.check.length) continue;
    for (const c of r.check) {
      const at = () => world.find((x) => x.txid === c.txid && x.index === c.index);
      if (c.id) { reset(s); at().id = '11'.repeat(32); await assert.rejects(facts(r), /wrongly/); reset(s); at().id = null; await assert.rejects(facts(r), /wrongly/); reset(s); at().spk = 'aa20' + '22'.repeat(32) + '87'; await assert.rejects(facts(r), /wrongly/); count += 3; }
      reset(s); at().amount += 1n; await assert.rejects(facts(r), /wrongly/); count++;
    }
  }
  assert.ok(count > 50); console.log(count, 'false stories caught');
});
test('no answer means asking the person', async () => {
  const s = S['kron-pool-sell'], r = see(s); reset(s); down = true; assert.match(await facts(r), /could not confirm/);
  reset(s); world = world.filter((x) => x.txid !== r.check[0].txid); assert.match(await facts(r), /could not confirm/); // a market coin that is really something else
});
test('a trade that would hold money for long is not signed alone', async () => {
  for (const n of ['buy', 'sell']) { const s = S[n], r = see(s); reset(s); assert.equal(await facts(r), ''); assert.match(await facts({ ...r, deadline: daa + 60_000n }), /long time/); assert.match(await facts({ ...r, deadline: 2n ** 62n }), /long time/); }
});
