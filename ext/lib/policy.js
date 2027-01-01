// The safety rules. This file decides what may be signed without asking. It knows nothing about the website:
// it only believes what it can prove from the transaction itself.
import { hashHex, le, hex } from './bytes.js';
import { PIN, SUFFIX } from './router.js';
import { lastPush, lnum, pieces, print } from './script.js';
import { CURVES, POOLS } from './kron-code.js';

export const KAS = 100_000_000n;
const ZERO = '0'.repeat(64), NETFEE = 10_000_000n, PLUS = /^[0-9a-f]{14}[0-7][0-9a-f]$/;
// Kasdeck's own fee key. A trade that pays its site fee to anybody else is never signed on its own.
const FEE = '114d4cf8ac3f67efec57bce0ead8fc5aa8a7b0368ab55bb688cdaa61f199001c';
// The token contracts the router knows: [kind, fingerprint, length before the state, length after it].
const TOKENS = [
  [1, '3d689d6273b7631e69f672d5ca744cb266ae997b04974196439858675cc04fe1', 34n, 11312n], [1, '734850b0af0aeef49f009167bf9ddd238fd8c5cdbe214234f97181ac6f5cc498', 34n, 3885n],
  [2, '2ed46a7edf5b168e67dba56998c58255235bebac436940a85115ca31d5c559f2', 0n, 2387n], [1, 'da96d352c404ad7835bc9857b9ae54ae634f41f83a837a5c913ab58cb9f0dec7', 34n, 7068n]];
// The other launchpads' coins (KaspaRocket, KasForge and Kasseal, KForge): how their program starts, and the fingerprint of what follows the coin's own details.
const PADS = {
  '3d689d6273b7631e69f672d5ca744cb266ae997b04974196439858675cc04fe1': ['6b20ff3ae732e3a2819bf9181f5aed6b1e9d0f7abea70a1dd655b8e777cbcbd2422b', 'b361e9dec692209f6ad5e086f09041cc06476c2642d3c0a3e2321c9341ce81a7'],
  '734850b0af0aeef49f009167bf9ddd238fd8c5cdbe214234f97181ac6f5cc498': ['6b209703112ee6e3555107cd168858992b77d3b74f655205b2b463b1f9ec2ec73cf7', '4f3c7aea48bde5ab8468fe4bbf0b1861758e776972af453a73805fa75d4db508'],
  'da96d352c404ad7835bc9857b9ae54ae634f41f83a837a5c913ab58cb9f0dec7': ['6b203c1a50add31375a61341f0e041c5eb35ba122684894d37fea8270441088c8564', '045d189472ac1e5ec545a6f68ed4ba81c9166e482754bdb41d92d7afe5b57ea0'] };
const KRON_CODE = '7dc133ff0889fd856c8c92d671a06f8851093097ee4b132f86f7d1f6bccc9642';
const FIELDS = [['recipient', 32], ['refund', 32], ['outKind', 8], ['outId', 32], ['outTpl', 32], ['outPre', 8], ['outSuf', 8], ['minOut', 8], ['inKind', 8], ['inId', 32], ['inTpl', 32], ['inPre', 8], ['inSuf', 8], ['inAmount', 8], ['feePk', 32], ['fee', 8], ['braidFee', 8], ['midMin', 8], ['deadline', 8], ['intent', 32], ['tkFloor', 8]];
const locked = (redeem) => 'aa20' + hashHex(redeem) + '87';

// The trade terms written inside a Braid deposit, only if they are exactly the ones the money is locked to.
export function terms(tx) {
  const p = tx.payload, head = '425254310400' + PIN;
  if (tx.version !== 1 || !p.startsWith(head) || hashHex(p.slice(0, -8)).slice(0, 8) !== p.slice(-8)) return null;
  const state = p.slice(head.length + 128, -8), t = {}; let at = 0;
  for (const [k, n] of FIELDS) {
    if (state.slice(at, at + 2) !== (n === 32 ? '20' : '08')) return null;
    const v = state.slice(at + 2, at + 2 + n * 2); if (v.length !== n * 2) return null;
    // Kaspa reads the last bit of a number as a minus sign. No honest trade has one, and read as a plain number it would look like a huge amount.
    if (n === 8 && !PLUS.test(v)) return null;
    t[k] = n === 32 ? v : lnum(v); at += 2 + n * 2;
  }
  if (at !== state.length) return null;
  const spk = locked('6b' + state + SUFFIX), coins = tx.outs.filter((o) => o.v === 0 && o.spk === spk && !o.cov);
  return coins.length === 1 ? { ...t, coin: coins[0], hash: spk.slice(4, 68) } : null;
}
const n8 = (n) => hex(le(n, 8));
const note = (owner, form, amount, code) => locked('20' + owner + '01' + form + '08' + n8(amount) + '0100' + code);
// A signature does not cover what the website says about coins the wallet does not sign for, nor which token a coin is. Those are listed here,
// and nothing is signed without asking until the network itself has confirmed every one of them (see facts.js).
const claim = (x, id = null) => ({ txid: x.txid, index: x.index, amount: x.amount, spk: x.spk, id });
// Amounts are written so that a negative one never fits.
const NOTE = /^20([0-9a-f]{64})01(0[0-3])08([0-9a-f]{14}[0-7][0-9a-f])0100([0-9a-f]+)$/, P2PK = /^20[0-9a-f]{64}ac$/;

// These coins only show a fingerprint in the transaction. The website sends the details along (`told`), and they count only when they give that exact fingerprint.
const PAD = /^([0-9a-f]{68})08([0-9a-f]{14}[0-7][0-9a-f])20([0-9a-f]{64})01([0-9a-f]{2})01([0-9a-f]{2})20([0-9a-f]{64})20([0-9a-f]{64})([0-9a-f]+)$/;
const padNote = (head, owner, form, amount, code) => locked(head + '08' + n8(amount) + '20' + owner + '01' + form + '010020' + ZERO + '20' + ZERO + code);
function details(told, most) {
  const m = new Map(); if (!Array.isArray(told)) return m;
  for (const d of told.slice(0, most)) if (typeof d === 'string' && d.length <= 40_000 && d.length % 2 === 0 && /^[0-9a-f]+$/.test(d)) m.set(locked(d), d);
  return m;
}

// A trade made directly on a KRON curve or pool. Accepted only when the KAS lands back in KRON's own published program,
// with the same rules as before, and the tokens end up with this wallet.
const SCALE = 1_000_000n, KRON_CODES = [KRON_CODE, '4fdf0f363ab28253f6999ddbd49509b85b63308881e7d0eccc4bbd1460ef5876'];
function direct(tx, signs, pk, r, own, sum) {
  const no = (why) => ({ ...r, why }), odd = 'This is not a trade the wallet can check by itself.';
  const [home, stock, ...rest] = tx.ins, [back, ...outs] = tx.outs;
  if (tx.version !== 1 || !stock || !back?.cov || back.cov.auth !== 0 || home.v || back.v) return no(odd);
  const code = lastPush(home.sig); if (!code || locked(code) !== home.spk) return no(odd);
  const st = NOTE.exec(lastPush(stock.sig)); if (!st || stock.v || locked(st[0]) !== stock.spk) return no(odd);
  const kind = print(code), pool = POOLS.includes(kind); if (!pool && !CURVES.includes(kind)) return no('This coin uses a version of KRON the wallet does not know.');
  if (tx.sub !== '0'.repeat(40) || tx.gas || tx.lock || tx.payload || tx.ins.some((x) => x.seq)) return no('This trade carries unusual settings.');
  const token = outs[0]?.cov?.id, house = back.cov.id; if (!token || token === house) return no(odd);
  if (st[1] !== house || st[2] !== '02' || !KRON_CODES.includes(hashHex(st[4]))) return no('This trade uses a token the wallet cannot check.');
  // Every other coin going in must be this wallet's own.
  let mine = 0n, plain = 0; const from = new Set([1]), check = [claim(home), claim(stock)];
  for (const [k, x] of rest.entries()) {
    const i = k + 2; if (own(x)) { if (!signs.has(i)) return no('Part of this trade is not covered by your signature.'); plain++; continue; }
    const m = NOTE.exec(lastPush(x.sig)); if (!m || x.v || locked(m[0]) !== x.spk || m[1] !== pk || m[2] !== '03' || m[4] !== st[4] || signs.has(i)) return no('This trade also touches coins or tokens it should not.');
    mine += lnum(m[3]); from.add(i); check.push(claim(x, token));
  }
  if (!plain || signs.size !== plain) return no('The trade did not say clearly what to sign.');
  // Where everything goes. KRON takes its fees as small plain payments; the wallet caps them together with Kasdeck's.
  // Fees may only go to the owners named inside KRON's program, or to Kasdeck.
  const owners = new Set(pieces(code).filter((x) => x.op === 32).map((x) => x.d));
  let fees = 0n, site = 0n; const notes = [];
  for (const o of outs) {
    if (o.v) return no(odd);
    if (o.cov) { if (o.cov.id !== token || !from.has(o.cov.auth)) return no('This trade also sends something elsewhere.'); notes.push(o); } else if (!own(o)) { if (!P2PK.test(o.spk) || !(o.spk === '20' + FEE + 'ac' || owners.has(o.spk.slice(2, 66)))) return no('This trade also pays somebody else.'); fees += o.amount; if (o.spk === '20' + FEE + 'ac') site += o.amount; }
  }
  // The new amounts are written in the token's own instructions. They count only if they give exactly the outputs above.
  const have = lnum(st[3]), all = have + mine, sizes = new Set();
  for (const p of pieces(stock.sig).slice(0, -1)) if (p.d && p.d.length % 16 === 0 && p.d.length <= 128) for (let i = 0; i < p.d.length; i += 16) if (PLUS.test(p.d.slice(i, i + 16))) sizes.add(lnum(p.d.slice(i, i + 16)));
  let left = null; for (const n of sizes) if (n <= all && notes[0].spk === note(house, '02', n, st[4])) left = n;
  if (left === null) return no('This trade uses a token the wallet cannot check.');
  const get = all - left; // what this wallet holds of the coin afterwards, out of the pieces used here
  if (get > 0n ? notes.length !== 2 || notes[1].spk !== note(pk, '03', get, st[4]) : notes.length !== 1) return no('The coins of this trade do not come to you.');
  if (notes.some((o, i) => o.amount > (i ? KAS / 2n : stock.amount > KAS / 2n ? stock.amount : KAS / 2n))) return no('This trade also sends something elsewhere.');
  // The KAS must be locked in the very same program again, with only its stock counters moved on.
  let next; if (pool) { const m = /08([0-9a-f]{16})08([0-9a-f]{16})20([0-9a-f]{64})08[0-9a-f]{16}20[0-9a-f]{64}/.exec(code.slice(0, 400)); if (!m || m.index % 2 || m[3] !== token || lnum(m[2]) !== have || back.amount % SCALE) return no(odd); next = code.slice(0, m.index) + '08' + n8(back.amount / SCALE) + '08' + n8(left) + code.slice(m.index + 36); } else { const m = /010020([0-9a-f]{64})08([0-9a-f]{16})/.exec(code.slice(0, 400)); if (!m || m.index % 2 || m[1] !== token || lnum(m[2]) !== have) return no(odd); next = code.slice(0, m.index + 70) + '08' + n8(left) + code.slice(m.index + 88); }
  if (locked(next) !== back.spk) return no('The KAS of this trade does not go back into KRON’s own program.');
  const net = sum(tx.ins) - sum(tx.outs), buying = get > mine, size = buying ? r.kas : back.amount < home.amount ? home.amount - back.amount : 0n;
  if (net < 0n || net > KAS) return no('The network fee is unusually high.');
  const cap = (size * 6n) / 100n; if (size <= 0n || fees > (cap > (KAS * 3n) / 4n ? cap : (KAS * 3n) / 4n) || site * 50n > size) return no('The fees are unusually high.');
  if (!buying && r.kas >= 0n) return no('This sell does not bring you any KAS.');
  return { ...r, kind: buying ? 'buy' : 'sell', coin: { id: token, raw: buying ? get - mine : mine - get }, fee: site, minOut: buying ? get - mine : -r.kas, check, proven: true };
}

// What a transaction does, seen from this wallet.
export function look(tx, list, pk, told) {
  const mine = '20' + pk + 'ac', own = (x) => x.v === 0 && x.spk === mine;
  const sum = (a) => a.reduce((n, x) => n + x.amount, 0n), signs = new Set(list);
  const out = sum(tx.ins.filter(own)) - sum(tx.outs.filter((o) => own(o) && !o.cov));
  const r = { kind: 'other', kas: out, fee: 0n, minOut: null, proven: false, why: '', check: [], deadline: null, checked: false, tokens: tx.ins.some((x) => !own(x)) };
  const no = (why) => ({ ...r, why });
  const t = terms(tx);
  if (!t) return direct(tx, signs, pk, r, own, sum);
  r.kind = t.inKind === 0n ? 'buy' : t.outKind === 0n ? 'sell' : 'swap'; r.fee = t.fee; r.minOut = t.minOut; r.deadline = t.deadline;
  if (t.recipient !== pk || t.refund !== pk) return no('This trade pays somebody else.');
  if (tx.sub !== '0'.repeat(40) || tx.gas || tx.lock || tx.ins.some((x) => x.seq)) return no('This trade carries unusual settings.');
  if (t.minOut <= 0n) return no('This trade does not guarantee you anything back.');
  if (t.fee ? t.feePk !== FEE : t.feePk !== ZERO) return no('The site fee goes to an unknown wallet.');
  if (tx.ins.some((x, i) => own(x) && !signs.has(i))) return no('Part of this trade is not covered by your signature.');
  const net = sum(tx.ins) - sum(tx.outs); if (net < 0n || net > NETFEE) return no('The network fee is unusually high.');
  const known = (k, a, b, c) => TOKENS.some((x) => BigInt(x[0]) === k && x[1] === a && x[2] === b && x[3] === c);
  if (r.kind === 'buy') {
    if (!known(t.outKind, t.outTpl, t.outPre, t.outSuf)) return no('This coin uses an unknown contract.');
    if (!tx.ins.every(own)) return no('This buy also touches coins or tokens it should not.');
    if (tx.outs.some((o) => o !== t.coin && (!own(o) || o.cov))) return no('This buy also pays somebody else.');
    if (t.fee * 50n > t.coin.amount || t.braidFee * 50n > t.coin.amount) return no('The fee is above 2%.');
    return { ...r, coin: { id: t.outId, raw: t.minOut }, proven: true };
  }
  if (r.kind === 'sell') {
    const kron = t.inKind === 2n && t.inTpl === TOKENS[2][1] && !t.inPre && t.inSuf === 2387n, pad = !kron && known(t.inKind, t.inTpl, t.inPre, t.inSuf) && Object.hasOwn(PADS, t.inTpl) ? PADS[t.inTpl] : null;
    if (!kron && !pad) return no('This coin uses an unknown contract.');
    const says = pad ? details(told, tx.ins.length) : null;
    let have = 0n, code = ''; const from = new Set();
    for (const [i, x] of tx.ins.entries()) {
      if (own(x)) continue;
      if (pad) {
        const d = !x.v && says.get(x.spk); if (!d) return no('Kasdeck did not say which coins this sells. Refresh the page and try again.');
        const m = PAD.exec(d), lent = m && parseInt(m[5], 16); // some coins carry a mark from the launchpad's curve; they are still this wallet's to sell
        if (!m || m[1] !== pad[0] || m[3] !== pk || m[4] !== '00' || lent > 3 || (!lent && m[6] !== ZERO) || m[7] !== ZERO || hashHex(m[8]) !== pad[1] || !signs.has(i)) return no('This sell uses a token the wallet cannot check.');
        code = m[8]; have += lnum(m[2]); from.add(i); continue;
      }
      const m = NOTE.exec(lastPush(x.sig));
      if (!m || x.v || locked(m[0]) !== x.spk || m[1] !== pk || m[2] !== '03' || hashHex(m[4]) !== KRON_CODE || signs.has(i)) return no('This sell uses a token the wallet cannot check.');
      code = m[4]; have += lnum(m[3]); from.add(i);
    }
    if (!from.size || have < t.inAmount) return no('This sell does not add up.');
    const make = (owner, wallet, n) => (pad ? padNote(pad[0], owner, wallet ? '00' : '03', n, code) : note(owner, wallet ? '03' : '01', n, code));
    const want = [make(t.hash, false, t.inAmount)]; if (have > t.inAmount) want.push(make(pk, true, have - t.inAmount));
    if (t.inAmount <= 0n || t.coin.amount > t.fee + t.braidFee + 2n * KAS) return no('This sell costs too much for what it guarantees.');
    for (const o of tx.outs) {
      if (o === t.coin || (own(o) && !o.cov)) continue;
      const k = o.cov && o.v === 0 && o.cov.id === t.inId && from.has(o.cov.auth) && o.amount <= KAS / 2n ? want.indexOf(o.spk) : -1;
      if (k < 0) return no('This sell also sends something elsewhere.');
      want.splice(k, 1);
    }
    if (want.length) return no('Your leftover tokens do not come back in this sell.');
    if (t.fee * 50n > t.minOut || t.braidFee * 50n > t.minOut || out > t.minOut) return no('This sell costs too much for what it guarantees.');
    return { ...r, coin: { id: t.inId, raw: t.inAmount }, check: [...from].map((i) => claim(tx.ins[i], t.inId)), proven: true };
  }
  return no('Swaps between two coins always need your click.');
}

// A trading session: signed once with the password, then trades inside its limits need no click until it ends.
// mode 'ask' means every trade is signed by hand. A session only exists in the browser's memory.
export const DEFAULTS = { mode: 'ask', perTrade: 100, budget: 500, mins: 60, sells: true, lock: 60 };
export const TIMES = [15, 60, 240];
export const kas = (n) => BigInt(Math.round(Number(n) * 1e8));
export function newRun(s, now = Date.now()) {
  const n = (v) => { const x = Number(v); if (!Number.isFinite(x) || x <= 0 || x > 10_000_000) throw new Error('Limits must be a number above 0.'); return Math.round(x * 100) / 100; };
  const perTrade = n(s.perTrade), budget = n(s.budget), mins = Number(s.mins);
  if (!TIMES.includes(mins)) throw new Error('Choose how long the session lasts.');
  if (perTrade > budget) throw new Error('One buy cannot be larger than the whole session.');
  return { from: now, until: now + mins * 60_000, mins, perTrade, budget, sells: s.sells === true, used: '0', count: 0 };
}
export const running = (run, now = Date.now()) => !!run && now >= run.from - 60_000 && now < run.until;
// May this be signed without asking? Returns { yes } or { why }.
export function auto(seen, run, now = Date.now()) {
  if (!seen.proven) return { why: seen.why };
  if (!seen.checked) return { why: 'The coins in this trade have not been checked with the Kaspa network.' };
  if (!run) return { why: 'No trading session is running.' };
  if (!running(run, now)) return { why: 'Your trading session has ended.' };
  if (seen.kind === 'sell') return run.sells ? { yes: true } : { why: 'This session is for buying only.' };
  if (seen.kind !== 'buy') return { why: 'This kind of trade always needs your click.' };
  if (seen.kas <= 0n || seen.kas > kas(run.perTrade)) return { why: `This is above your ${run.perTrade} KAS limit for one buy.` };
  if (BigInt(run.used) + seen.kas > kas(run.budget)) return { why: `This would pass the ${run.budget} KAS of this session.` };
  return { yes: true };
}
// Is what a sell guarantees far below the coin's price right now? `market` comes from another service than Kasdeck.
export function fairSell(seen, market) {
  const now = Number(market?.spot_num_sompi) / Number(market?.spot_den);
  if (!Number.isFinite(now) || now <= 0 || !seen.coin) return { why: 'The price of this coin could not be checked.' };
  // What you pay to make the sale counts too. On a very small sale that can be most of it.
  const worth = now * Number(seen.coin.raw), gets = Number(seen.minOut) - Math.max(0, Number(seen.kas));
  return gets >= worth * 0.7 ? { yes: true } : { why: `After costs this guarantees you ${Math.min(100, Math.max(1, Math.round((1 - gets / worth) * 100)))}% less than the price right now. Very small sells do this, and large sells of small coins.` };
}
