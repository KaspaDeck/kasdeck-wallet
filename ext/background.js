// The wallet itself. Only this file ever holds the unlocked key, in memory that the browser wipes when it closes.
import { goodPhrase, keysOf, tidy } from './lib/keys.js';
import { open as unseal, seal } from './lib/vault.js';
import { readTx, signText, signTx } from './lib/tx.js';
import { auto, DEFAULTS, kas, look, spent } from './lib/policy.js';
import * as net from './lib/net.js';
import { prices } from './lib/worth.js';

const SITES = ['https://kasdeck.onrender.com', 'http://localhost:4321'], HOME = chrome.runtime.getURL('');
const local = chrome.storage.local, session = chrome.storage.session;
local.setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' });
const get = async (k, d) => (await local.get(k))[k] ?? d;
const fail = (message, code = -1) => { throw Object.assign(new Error(message), { code }); };
const settings = async () => ({ ...DEFAULTS, ...(await get('settings', {})) });

/* ---------- locked and unlocked ---------- */
async function key() {
  const { live } = await session.get('live');
  if (!live) return null;
  if (live.until && Date.now() > live.until) { await lock(); return null; }
  return live;
}
async function touch(k) { const m = (await settings()).lock, until = m ? Date.now() + m * 60_000 : 0; await session.set({ live: { sk: k.sk, until } }); if (m) chrome.alarms.create('lock', { when: until + 500 }); else chrome.alarms.clear('lock'); }
async function lock() { await session.remove('live'); chrome.alarms.clear('lock'); }
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'lock') key(); });
async function phraseWith(password) { return unseal((await get('vault')) || fail('There is no wallet yet.'), password); }
async function unlock(password) { const k = keysOf(await phraseWith(password)); if (k.pk !== (await get('me')).pk) fail('This wallet file does not match its address.'); await touch(k); return k; }

/* ---------- asking the person ---------- */
const waiting = new Map();
function ask(what) {
  if (waiting.size) { chrome.windows.update([...waiting.values()][0].win, { focused: true }).catch(() => {}); fail('Another request is already open in Kasdeck Wallet. Answer that one first.', 4001); }
  const id = crypto.randomUUID();
  return new Promise((yes, no) => {
    const w = { what, yes, no, win: null }; waiting.set(id, w);
    chrome.windows.create({ url: `${HOME}app.html?ask=${id}`, type: 'popup', width: 400, height: 640, focused: true }).then((x) => { w.win = x.id; }, () => settle(id, false));
  });
}
function settle(id, ok) { const w = waiting.get(id); if (!w) return; waiting.delete(id); if (w.win) chrome.windows.remove(w.win).catch(() => {}); if (ok) w.yes(); else w.no(Object.assign(new Error('You said no in Kasdeck Wallet.'), { code: 4001 })); }
chrome.windows.onRemoved.addListener((win) => { for (const [id, w] of waiting) if (w.win === win) settle(id, false); });

/* ---------- the website ---------- */
let line = Promise.resolve(); // one signature at a time, so the daily limit cannot be raced
const inLine = (f) => { const r = line.then(f); line = r.catch(() => {}); return r; };
async function note(kind, sum) { const now = Date.now(); await local.set({ log: [{ t: now, k: String(sum > 0n ? sum : 0n), kind }, ...(await get('log', [])).filter((x) => now - x.t < 86_400_000)].slice(0, 2000) }); }
async function site(origin, method, p) {
  const me = await get('me'), sites = await get('sites', []), known = sites.includes(origin);
  if (method === 'getAccounts') return me && known ? [me.address] : [];
  if (!me) { chrome.tabs.create({ url: HOME + 'app.html?setup' }); fail('Set up your Kasdeck Wallet first, then connect again.', 4100); }
  if (method === 'requestAccounts') {
    if (!known) { await ask({ kind: 'connect', origin }); await local.set({ sites: [...new Set([...(await get('sites', [])), origin])] }); }
    return [me.address];
  }
  if (!known) fail('Connect Kasdeck Wallet first.', 4100);
  if (method === 'getPublicKey') return me.pk;
  if (method === 'disconnect') { await local.set({ sites: sites.filter((s) => s !== origin) }); return true; }
  if (method === 'signMessage') {
    const m = p?.message; if (typeof m !== 'string' || !m || m.length > 2000) fail('That message cannot be signed.');
    await ask({ kind: 'message', origin, message: m }); return signText(m, (await key() || fail('The wallet is locked.')).sk);
  }
  if (method === 'signPskt') {
    const tx = readTx(p?.txJsonString), list = (Array.isArray(p.signInputs) ? p.signInputs : []).map((x) => (x && (x.sighashType ?? 1) === 1 ? x.index : -1));
    if (!list.length || new Set(list).size !== list.length || list.some((i) => !Number.isInteger(i) || !tx.ins[i])) fail('The trade did not say clearly what to sign.');
    const seen = look(tx, list, me.pk, p.notes);
    const quick = await inLine(async () => {
      const live = await key(), a = auto(seen, await settings(), await get('log', []));
      if (!live) return { why: 'The wallet is locked.' };
      if (!a.yes) return a;
      if (seen.kind === 'buy') await note('buy', seen.kas); else await note('sell', 0n);
      await touch(live); return { signed: signTx(tx, list, live.sk) };
    });
    if (quick.signed) return JSON.stringify(quick.signed);
    await ask({ kind: 'trade', origin, why: quick.why, seen: { kind: seen.kind, kas: String(seen.kas), fee: String(seen.fee), minOut: seen.minOut === null ? null : String(seen.minOut), proven: seen.proven, tokens: seen.tokens } });
    return JSON.stringify(signTx(tx, list, (await key() || fail('The wallet is locked.')).sk));
  }
  fail('Kasdeck Wallet does not know that request.');
}

/* ---------- the wallet's own windows ---------- */
const plain = (n) => { const m = /^(\d{1,11})(?:[.,](\d{1,8}))?$/.exec(String(n).trim()); return m ? BigInt(m[1]) * 100_000_000n + BigInt((m[2] || '').padEnd(8, '0')) : fail('Enter an amount in KAS, for example 12.5'); };
const planned = async (to, amount) => { const me = await get('me'), script = '20' + me.pk + 'ac', [list, per] = await Promise.all([net.coins(me.address, script), net.rate()]); return net.plan(list, String(to).trim(), amount === 'max' ? null : plain(amount), script, per); };
const tellPages = async (name, data) => { for (const t of await chrome.tabs.query({})) chrome.tabs.sendMessage(t.id, { to: 'page', name, data }).catch(() => {}); };
const ui = {
  async state() { const log = await get('log', []); return { me: await get('me', null), hidden: await get('hidden', false), live: !!(await key()), settings: await settings(), sites: await get('sites', []), spent: String(spent(log)), log: log.filter((x) => Date.now() - x.t < 86_400_000).slice(0, 20) }; },
  async create({ phrase, password, set }) {
    if (await get('vault')) fail('There is already a wallet here.'); if (String(password).length < 10) fail('Use a password of at least 10 characters.'); if (!goodPhrase(phrase)) fail('That recovery phrase is not valid. Check the words and their order.');
    const k = keysOf(phrase), vault = await seal(tidy(phrase), password); if (keysOf(await unseal(vault, password)).pk !== k.pk) fail('The wallet could not be saved safely. Try again.');
    await local.set({ vault, me: { address: k.address, pk: k.pk }, sites: [], log: [] }); await ui.settings(set || {}); await touch(k); return ui.state();
  },
  async unlock({ password }) { await unlock(password); return ui.state(); },
  async lock() { await lock(); return ui.state(); },
  async settings(s) {
    const now = await settings(), n = (v, d) => { const x = Number(v); return v === undefined ? d : Number.isFinite(x) && x > 0 && x <= 10_000_000 ? Math.round(x * 100) / 100 : fail('Limits must be a number above 0.'); };
    const next = { buys: s.buys === undefined ? now.buys : !!s.buys, sells: s.sells === undefined ? now.sells : !!s.sells, perTrade: n(s.perTrade, now.perTrade), perDay: n(s.perDay, now.perDay), lock: [0, 15, 60, 240].includes(s.lock) ? s.lock : now.lock };
    if (next.perDay < next.perTrade) fail('The 24 hour limit cannot be smaller than the limit for one buy.');
    await local.set({ settings: next }); const k = await key(); if (k) await touch(k); return ui.state();
  },
  async reveal({ password }) { return phraseWith(password); },
  async remove({ password }) { await phraseWith(password); await lock(); await local.clear(); tellPages('accountsChanged', []); return ui.state(); },
  async forget({ origin }) { await local.set({ sites: (await get('sites', [])).filter((s) => s !== origin) }); tellPages('accountsChanged', []); return ui.state(); },
  async worth() { // the balance itself comes from the Kaspa network, the rest is only for show
    const me = await get('me'), [own, d] = await Promise.all([net.balance(me.address).then(String, () => null), prices(me.address).catch(() => null)]);
    if (own === null && !d) fail('No reply from the Kaspa network. Try again.');
    const out = { usd: 0, line: [], coins: [], moves: [], at: Date.now(), ...d, kas: own === null ? d.kas ?? 0 : Number(own) / 1e8 };
    if ((await get('me'))?.pk === me.pk) await local.set({ worth: out }); return out;
  },
  async last() { return get('worth', null); },
  async hide({ on }) { await local.set({ hidden: !!on }); return !!on; },
  async balance() { return String(await net.balance((await get('me')).address)); },
  async plan({ dest, amount }) { const p = await planned(dest, amount); return { sends: String(p.sends), fee: String(p.fee) }; },
  // The amount and fee shown on screen are sent back, and anything different is refused.
  async send({ dest, amount, password, sends, fee }) { const k = keysOf(await phraseWith(password)), p = await planned(dest, amount); if (String(p.sends) !== sends || p.fee > BigInt(fee) * 2n) fail('Your balance changed. Check the amount and try again.'); return net.send(net.sign(p, k.sk)); },
  async pending({ id }) { const w = waiting.get(id); return w ? { ...w.what, live: !!(await key()) } : null; },
  async answer({ id, ok, password }) {
    if (!waiting.has(id)) fail('This request has ended.');
    if (ok && waiting.get(id).what.kind !== 'connect') { const k = await key(); if (k) await touch(k); else await unlock(password); }
    settle(id, !!ok); return true;
  },
  async ping() { return true; },
};
chrome.runtime.onMessage.addListener((m, from, reply) => {
  const own = from.id === chrome.runtime.id && from.url?.startsWith(HOME), page = from.id === chrome.runtime.id && from.tab && from.frameId === 0 && SITES.includes(from.origin);
  const job = m?.to === 'wallet' && own && Object.hasOwn(ui, m.op) ? ui[m.op](m) : m?.to === 'site' && page ? site(from.origin, m.method, m.params) : null;
  if (!job) return false;
  job.then((result) => reply({ result }), (e) => reply({ error: { code: e.code ?? -1, message: String(e.message || 'Something went wrong').slice(0, 300) } }));
  return true;
});
chrome.runtime.onInstalled.addListener(async (d) => { if (d.reason === 'install' && !(await get('vault'))) chrome.tabs.create({ url: HOME + 'app.html?setup' }); });
