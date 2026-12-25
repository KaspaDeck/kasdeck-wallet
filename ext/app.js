// Every window of the wallet: setting up, the small panel, and the yes or no questions.
import { goodPhrase, newPhrase, scriptOf, tidy } from './lib/keys.js';
const $ = (s) => document.querySelector(s), main = $('#main'), tools = $('#tools');
const h = (tag, p, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p || {})) { if (v === false || v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (['value', 'checked', 'disabled', 'hidden'].includes(k)) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
const call = async (op, args) => { const r = await chrome.runtime.sendMessage({ ...args, to: 'wallet', op }); if (!r) throw new Error('The wallet did not answer. Try again.'); if (r.error) throw new Error(r.error.message); return r.result; };
const kas = (n, d = 2) => (Number(BigInt(n)) / 1e8).toLocaleString('en-US', { maximumFractionDigits: d });
const show = (...kids) => { main.replaceChildren(...kids.flat().filter(Boolean)); };
const err = () => h('p', { class: 'down', role: 'alert' });
const pass = (label, auto = 'current-password') => { const i = h('input', { type: 'password', autocomplete: auto }); return { i, el: h('label', { class: 'f' }, label, i) }; };
// A button that waits, and puts any problem in the given line.
const doing = (label, cls, out, f) => { const b = h('button', { type: 'button', class: cls, onclick: async () => { out.textContent = ''; b.disabled = true; try { await f(); } catch (e) { out.textContent = e.message; } finally { b.disabled = false; } } }, label); return b; };
const onEnter = (input, b) => input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); b.click(); } });
const sw = (title, says, on, f) => { const i = h('input', { type: 'checkbox', role: 'switch', checked: on, onchange: () => f(i.checked, i) }); return h('label', { class: 'sw' }, h('div', {}, h('b', {}, title), h('span', { class: 'dim' }, says)), i); };
const query = new URLSearchParams(location.search);

/* ---------- setting up ---------- */
function setup() {
  document.body.classList.add('wide');
  show(h('h1', {}, 'A trading wallet that keeps up with you'), h('p', { class: 'dim' }, 'Quick buys on Kasdeck go through without a pop-up, inside limits you choose. Keys stay on this computer. Kasdeck cannot see or restore them.'),
    h('p', { class: 'alert' }, 'This is a first test version and has not had an outside security review. Only keep an amount in it that you can afford to lose.'),
    h('button', { type: 'button', class: 'go', onclick: () => words(newPhrase()) }, 'Create a new wallet'), h('button', { type: 'button', class: 'btn', onclick: bringBack }, 'Use a recovery phrase I already have'));
}
function words(phrase) {
  const list = phrase.split(' '), ol = h('ol', { class: 'words cover' }, list.map((w) => h('li', {}, h('span', {}, w))));
  const next = h('button', { type: 'button', class: 'go', disabled: true, onclick: () => confirmWords(phrase) }, 'I wrote them down');
  const see = h('button', { type: 'button', class: 'btn', onclick: () => { ol.classList.remove('cover'); see.hidden = true; next.disabled = false; } }, 'Show the words');
  show(h('h1', {}, 'Write down these 24 words'), h('p', { class: 'dim' }, 'They are the only way to get your wallet back. Write them on paper, in order. Anyone who sees them can take everything, so no photos, no notes app, and never type them into a website or a chat.'), ol, see, next);
}
function confirmWords(phrase) {
  const list = phrase.split(' '), pick = new Set(); while (pick.size < 3) pick.add(crypto.getRandomValues(new Uint32Array(1))[0] % 24);
  const at = [...pick].sort((a, b) => a - b), f = at.map((n) => h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' })), out = err();
  const b = doing('Continue', 'go', out, async () => { if (!at.every((n, i) => tidy(f[i].value) === list[n])) throw new Error('Those words do not match. Check your paper.'); password(phrase); });
  onEnter(f[2], b);
  show(h('h1', {}, 'Check your copy'), at.map((n, i) => h('label', { class: 'f' }, `Word ${n + 1}`, f[i])), out, b, h('button', { type: 'button', class: 'btn', onclick: () => words(phrase) }, 'Back to the words'));
  f[0].focus();
}
function bringBack() {
  const t = h('textarea', { autocomplete: 'off', spellcheck: 'false' }), out = err();
  show(h('h1', {}, 'Use your recovery phrase'), h('p', { class: 'dim' }, 'For daily trading it is safer to create a new wallet and move a small amount into it, so your main wallet stays apart.'), h('label', { class: 'f' }, '12 or 24 words, in order', t), out,
    doing('Continue', 'go', out, async () => { if (!goodPhrase(t.value)) throw new Error('That recovery phrase is not valid. Check the words and their order.'); password(tidy(t.value)); }), h('button', { type: 'button', class: 'btn', onclick: setup }, 'Back'));
  t.focus();
}
function password(phrase) {
  const a = pass('New password, 10 characters or more', 'new-password'), c = pass('Repeat the password', 'new-password'), out = err();
  const b = doing('Continue', 'go', out, async () => { if (a.i.value.length < 10) throw new Error('Use at least 10 characters.'); if (a.i.value !== c.i.value) throw new Error('The two passwords are not the same.'); limits(phrase, a.i.value); });
  onEnter(c.i, b);
  show(h('h1', {}, 'Choose a password'), h('p', { class: 'dim' }, 'It locks the wallet on this computer. It cannot be reset. If you forget it, only the 24 words help.'), a.el, c.el, out, b); a.i.focus();
}
function limits(phrase, pw) {
  const one = h('input', { type: 'number', min: 1, value: 100, inputmode: 'decimal' }), day = h('input', { type: 'number', min: 1, value: 500, inputmode: 'decimal' }), out = err(); let on = true;
  show(h('h1', {}, 'Set your limits'), h('p', { class: 'dim' }, 'Inside these limits, buys on Kasdeck are signed at once. Above them the wallet asks first.'),
    sw('Buy without asking', 'Only for trades that pay the coins back to this wallet.', true, (v) => { on = v; }), h('div', { class: 'row' }, h('label', { class: 'f' }, 'One buy, KAS', one), h('label', { class: 'f' }, '24 hours, KAS', day)), out,
    doing('Finish', 'go', out, async () => { const s = await call('create', { phrase, password: pw, set: { buys: on, perTrade: one.value, perDay: day.value } }); ready(s); }));
}
const ready = (s) => show(h('h1', {}, 'Your wallet is ready'), h('p', { class: 'dim' }, 'Send a small amount of KAS to this address, then choose Kasdeck Wallet under Connect wallet on Kasdeck.'), address(s.me.address), h('p', { class: 'dim' }, 'To keep it close: click the puzzle piece at the top of Chrome, then the pin next to Kasdeck Wallet.'));
const address = (a) => { const b = h('button', { type: 'button', class: 'btn mini', onclick: async () => { await navigator.clipboard.writeText(a); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); } }, 'Copy'); return h('div', { class: 'addr' }, h('span', {}, a), b); };

/* ---------- the panel ---------- */
function locked(s) {
  tools.replaceChildren(); const p = pass('Password'), out = err(), b = doing('Unlock', 'go', out, async () => home(await call('unlock', { password: p.i.value })));
  onEnter(p.i, b); show(h('h1', {}, 'Locked'), address(s.me.address), p.el, out, b); p.i.focus();
}
function home(s) {
  tools.replaceChildren(h('button', { type: 'button', class: 'btn mini', onclick: async () => locked(await call('lock')) }, 'Lock'));
  const out = err(), bal = h('div', { class: 'big n' }, '…'), S = s.settings;
  const change = async (set, undo) => { out.textContent = ''; try { home(await call('settings', set)); } catch (e) { out.textContent = e.message; undo?.(); } };
  const num = (k, label) => { const i = h('input', { type: 'number', min: 1, value: S[k], inputmode: 'decimal', onchange: () => change({ [k]: i.value }, () => { i.value = S[k]; }) }); return h('label', { class: 'f' }, label, i); };
  const lockSel = h('select', { onchange: () => change({ lock: Number(lockSel.value) }) }, [[15, 'After 15 minutes'], [60, 'After 1 hour'], [240, 'After 4 hours'], [0, 'When the browser closes']].map(([v, t]) => h('option', { value: v }, t))); lockSel.value = S.lock;
  show(h('div', {}, bal), address(s.me.address), h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', onclick: () => sendForm(s) }, 'Send'), h('button', { type: 'button', class: 'btn', onclick: () => more(s) }, 'Recovery & more')), out,
    h('div', { class: 'set' }, sw('Buy without asking', 'Quick buys on Kasdeck go through at once.', S.buys, (v) => change({ buys: v })),
      S.buys && [h('div', { class: 'row' }, num('perTrade', 'One buy, KAS'), num('perDay', '24 hours, KAS')), h('div', {}, h('progress', { class: 'bar', max: S.perDay, value: Math.min(S.perDay, Number(s.spent) / 1e8), 'aria-label': 'Used of the 24 hour limit' }), h('p', { class: 'dim n' }, `${kas(s.spent)} of ${S.perDay.toLocaleString('en-US')} KAS used in the last 24 hours`))],
      sw('Sell without asking', 'For coins launched on KRON. There is no limit on size, so a hacked Kasdeck page could sell your coins at a bad price. The KAS would still come to you.', S.sells, (v) => change({ sells: v })), h('label', { class: 'f' }, 'Lock by itself', lockSel)),
    s.log.length > 0 && h('div', { class: 'set' }, h('h2', {}, 'Signed without asking'), h('ul', { class: 'log n' }, s.log.slice(0, 5).map((x) => h('li', {}, h('span', { class: 'dim' }, new Date(x.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })), h('span', {}, x.kind === 'buy' ? `Buy, ${kas(x.k)} KAS` : 'Sell'))))),
    s.sites.length > 0 && h('div', { class: 'set' }, h('h2', {}, 'Connected sites'), s.sites.map((o) => h('div', { class: 'addr' }, h('span', {}, o.replace(/^https?:\/\//, '')), h('button', { type: 'button', class: 'btn mini', onclick: async () => home(await call('forget', { origin: o })) }, 'Disconnect')))));
  call('balance').then((b) => bal.replaceChildren(kas(b), ' ', h('small', {}, 'KAS')), (e) => { bal.replaceChildren('–'); out.textContent = e.message; });
}
const back = (s) => h('button', { type: 'button', class: 'btn', onclick: () => home(s) }, 'Back');
function sendForm(s) {
  const to = h('input', { type: 'text', placeholder: 'kaspa:…', spellcheck: 'false', autocomplete: 'off' }), amt = h('input', { type: 'text', inputmode: 'decimal', placeholder: '0.00' }), out = err(); let max = false;
  amt.addEventListener('input', () => { max = false; });
  show(h('h1', {}, 'Send KAS'), h('label', { class: 'f' }, 'To', to), h('label', { class: 'f' }, 'Amount', amt), h('button', { type: 'button', class: 'btn mini', onclick: () => { max = true; amt.value = 'Everything'; } }, 'Max'), out,
    doing('Review', 'go', out, async () => { const a = to.value.trim(), amount = max ? 'max' : amt.value; if (!scriptOf(a)) throw new Error('That is not a valid Kaspa address.'); const p = await call('plan', { dest: a, amount }); review(s, a, amount, p); }), back(s)); to.focus();
}
function review(s, to, amount, p) {
  const w = pass('Password'), out = err(), b = doing('Send now', 'go', out, async () => { const id = await call('send', { dest: to, amount, password: w.i.value, sends: p.sends, fee: p.fee }); show(h('h1', {}, 'Sent'), h('p', { class: 'dim' }, `${kas(p.sends, 8)} KAS is on its way.`), h('div', { class: 'box' }, id), back(s)); });
  onEnter(w.i, b); show(h('h1', {}, 'Check before you send'), h('dl', {}, h('dt', {}, 'Amount'), h('dd', { class: 'n' }, kas(p.sends, 8) + ' KAS'), h('dt', {}, 'Network fee'), h('dd', { class: 'n' }, kas(p.fee, 8) + ' KAS'), h('dt', {}, 'To'), h('dd', {}, to)), h('p', { class: 'dim' }, 'A payment cannot be undone.'), w.el, out, b, back(s)); w.i.focus();
}
function more(s) {
  const w = pass('Password'), out = err();
  show(h('h1', {}, 'Recovery & more'), h('p', { class: 'dim' }, 'Only show the words when you are alone. Nobody from Kasdeck will ever ask for them.'), w.el, out,
    doing('Show my recovery phrase', 'btn', out, async () => { const ph = await call('reveal', { password: w.i.value }); show(h('h1', {}, 'Your recovery phrase'), h('ol', { class: 'words' }, ph.split(' ').map((x) => h('li', {}, h('span', {}, x)))), back(s)); }),
    h('div', { class: 'set' }, h('p', { class: 'dim' }, 'Removing deletes the wallet from this browser. Without your written words, the money in it is gone for good.'), doing('Remove this wallet', 'btn down', out, async () => { if (!confirm('Remove this wallet from this browser? You need your written recovery phrase to get it back.')) return; await call('remove', { password: w.i.value }); location.reload(); })), back(s)); w.i.focus();
}

/* ---------- yes or no ---------- */
async function question(id) {
  document.body.classList.add('ask'); const q = await call('pending', { id }); if (!q) { show(h('p', { class: 'dim' }, 'This request has ended.')); return; }
  setInterval(() => call('ping').catch(() => {}), 20_000); // keeps the wallet awake while you read
  const host = q.origin.replace(/^https?:\/\//, ''), need = !q.live && q.kind !== 'connect', w = pass('Password'), out = err();
  const yes = doing(q.kind === 'connect' ? 'Connect' : need ? 'Unlock and approve' : 'Approve', 'go', out, () => call('answer', { id, ok: true, password: w.i.value }).then(() => window.close()));
  yes.disabled = true; setTimeout(() => { yes.disabled = false; }, 700); onEnter(w.i, yes);
  const kids = [], S = q.seen;
  if (q.kind === 'connect') kids.push(h('h1', {}, `Connect to ${host}?`), h('p', { class: 'dim' }, 'It will see your address and balance, and can ask for trades. Your limits decide what goes through without a question.'));
  if (q.kind === 'message') kids.push(h('h1', {}, 'Sign this message?'), h('p', { class: 'dim' }, `${host} asks. Signing a message is free and moves no money.`), h('div', { class: 'box' }, q.message));
  if (q.kind === 'trade') kids.push(h('h1', {}, S.kind === 'buy' && S.proven ? 'Approve this buy?' : S.kind === 'sell' && S.proven ? 'Approve this sell?' : 'Approve this trade?'),
    h('dl', {}, BigInt(S.kas) >= 0n ? [h('dt', {}, 'Leaves your wallet'), h('dd', { class: 'n' }, kas(S.kas, 4) + ' KAS')] : [h('dt', {}, 'Comes in'), h('dd', { class: 'n up' }, kas(-BigInt(S.kas), 4) + ' KAS')], S.kind === 'sell' && S.proven && [h('dt', {}, 'You get at least'), h('dd', { class: 'n' }, kas(S.minOut, 2) + ' KAS')], BigInt(S.fee) > 0n && S.proven && [h('dt', {}, 'Kasdeck fee'), h('dd', { class: 'n' }, kas(S.fee, 4) + ' KAS')], h('dt', {}, 'From'), h('dd', {}, host)),
    S.proven ? h('p', { class: 'dim' }, 'Checked: this trade pays out to your own wallet. ' + q.why) : h('p', { class: 'alert' }, q.why + (S.tokens ? ' It can also move your coins, so only approve a trade you just started.' : ' Only approve a trade you just started.')));
  show(...kids, need && w.el, out, yes, h('button', { type: 'button', class: 'btn', onclick: () => call('answer', { id, ok: false }).finally(() => window.close()) }, 'No')); if (need) w.i.focus();
}

const s = await call('state');
if (query.get('ask')) question(query.get('ask')); else if (!s.me && query.has('setup')) setup();
else if (!s.me) { chrome.tabs.create({ url: chrome.runtime.getURL('app.html?setup') }); window.close(); }
else { if (query.has('setup')) document.body.classList.add('wide'); if (s.live) home(s); else locked(s); }
