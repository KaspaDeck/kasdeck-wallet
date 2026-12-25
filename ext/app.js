// Every window of the wallet: setting up, the small panel, and the yes or no questions.
import { qr } from './lib/qr.js';
import { worth } from './lib/worth.js';
import { goodPhrase, newPhrase, scriptOf, tidy } from './lib/keys.js';
const $ = (s) => document.querySelector(s), main = $('#main'), tools = $('#tools');
const h = (tag, p, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(p || {})) { if (v === false || v == null) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (['value', 'checked', 'disabled', 'hidden'].includes(k)) e[k] = v; else e.setAttribute(k, v); } e.append(...kids.flat().filter((x) => x != null && x !== false)); return e; };
// The browser may put the wallet to sleep in the middle of a question. Plain reading is then simply asked again; nothing that signs or sends is.
const AGAIN = new Set(['state', 'last', 'worth', 'pending', 'ping']);
const ask = (m) => chrome.runtime.sendMessage(m);
const call = async (op, args) => { const m = { ...args, to: 'wallet', op }, r = await (AGAIN.has(op) ? ask(m).then((x) => x || ask(m), () => ask(m)) : ask(m)); if (!r) throw new Error('The wallet did not answer. Try again.'); if (r.error) throw new Error(r.error.message); return r.result; };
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
const step = (n) => h('div', { class: 'steps', role: 'img', 'aria-label': `Step ${n} of 4` }, [1, 2, 3, 4].map((k) => h('i', { class: k <= n ? 'on' : '' })));
function setup() {
  document.body.classList.add('wide');
  show(h('img', { src: 'icons/mark.svg', alt: '', width: 56, height: 56, class: 'mark' }), h('h1', {}, 'A trading wallet that keeps up with you'), h('p', { class: 'dim' }, 'Quick buys on Kasdeck go through without a pop-up, inside limits you choose. Keys stay on this computer. Kasdeck cannot see or restore them.'),
    h('p', { class: 'alert' }, 'This is a first test version and has not had an outside security review. Only keep an amount in it that you can afford to lose.'),
    h('button', { type: 'button', class: 'go', onclick: () => words(newPhrase()) }, 'Create a new wallet'), h('button', { type: 'button', class: 'btn', onclick: bringBack }, 'Use a recovery phrase I already have'));
}
function words(phrase) {
  const list = phrase.split(' '), ol = h('ol', { class: 'words cover' }, list.map((w) => h('li', {}, h('span', {}, w))));
  const next = h('button', { type: 'button', class: 'go', disabled: true, onclick: () => confirmWords(phrase) }, 'I wrote them down');
  const see = h('button', { type: 'button', class: 'btn', onclick: () => { ol.classList.remove('cover'); see.hidden = true; next.disabled = false; } }, 'Show the words');
  show(step(1), h('h1', {}, 'Write down these 24 words'), h('p', { class: 'dim' }, 'They are the only way to get your wallet back. Write them on paper, in order. Anyone who sees them can take everything, so no photos, no notes app, and never type them into a website or a chat.'), ol, see, next);
}
function confirmWords(phrase) {
  const list = phrase.split(' '), pick = new Set(); while (pick.size < 3) pick.add(crypto.getRandomValues(new Uint32Array(1))[0] % 24);
  const at = [...pick].sort((a, b) => a - b), f = at.map((n) => h('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' })), out = err();
  const b = doing('Continue', 'go', out, async () => { if (!at.every((n, i) => tidy(f[i].value) === list[n])) throw new Error('Those words do not match. Check your paper.'); password(phrase); });
  onEnter(f[2], b);
  show(step(2), h('h1', {}, 'Check your copy'), at.map((n, i) => h('label', { class: 'f' }, `Word ${n + 1}`, f[i])), out, b, h('button', { type: 'button', class: 'btn', onclick: () => words(phrase) }, 'Back to the words'));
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
  show(step(3), h('h1', {}, 'Choose a password'), h('p', { class: 'dim' }, 'It locks the wallet on this computer. It cannot be reset. If you forget it, only the 24 words help.'), a.el, c.el, out, b); a.i.focus();
}
function limits(phrase, pw) {
  const one = h('input', { type: 'number', min: 1, value: 100, inputmode: 'decimal' }), day = h('input', { type: 'number', min: 1, value: 500, inputmode: 'decimal' }), out = err(); let on = true;
  show(step(4), h('h1', {}, 'Set your limits'), h('p', { class: 'dim' }, 'Inside these limits, buys on Kasdeck are signed at once. Above them the wallet asks first.'),
    sw('Buy without asking', 'Only for trades that pay the coins back to this wallet.', true, (v) => { on = v; }), h('div', { class: 'row' }, h('label', { class: 'f' }, 'One buy, KAS', one), h('label', { class: 'f' }, '24 hours, KAS', day)), out,
    doing('Finish', 'go', out, async () => { const s = await call('create', { phrase, password: pw, set: { buys: on, perTrade: one.value, perDay: day.value } }); ready(s); }));
}
const ready = (s) => show(h('h1', {}, 'Your wallet is ready'), h('p', { class: 'dim' }, 'Send a small amount of KAS to this address, then choose Kasdeck Wallet under Connect wallet on Kasdeck.'), address(s.me.address), h('p', { class: 'dim' }, 'To keep it close: click the puzzle piece at the top of Chrome, then the pin next to Kasdeck Wallet.'));
const address = (a) => { const b = h('button', { type: 'button', class: 'btn mini', onclick: async () => { await navigator.clipboard.writeText(a); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1500); } }, 'Copy'); return h('div', { class: 'addr' }, h('span', {}, a), b); };

/* ---------- the panel ---------- */
const PATHS = { lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', eye: 'M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z', shut: 'M3 9c2 3 5.400 5 9 5s7-2 9-5M6 13l-2 3M12 14v4M18 13l2 3', down: 'M12 4v14M6 12l6 6 6-6', up: 'M12 20V6M6 12l6-6 6 6', trade: 'M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4', back: 'M15 5l-7 7 7 7', bolt: 'M13 2 5 13h6l-1 9 9-12h-6z' };
const svg = (tag, p, ...kids) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(p)) e.setAttribute(k, v); e.append(...kids); return e; };
const icon = (n, size = 18) => svg('svg', { viewBox: '0 0 24 24', width: size, height: size, class: 'i', 'aria-hidden': 'true' }, svg('path', { d: PATHS[n] }));
const round = (n, says, f) => h('button', { type: 'button', class: 'ico', 'aria-label': says, title: says, onclick: f }, icon(n));
const usd = (n) => (n > 0 && n < 0.01 ? '<$0.01' : '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const coinPrice = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const amount = (n) => n.toLocaleString('en-US', n >= 1000 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 6 });
const pct = (x, cls = 'pct') => (x == null ? null : h('span', { class: `${cls} n ${Math.abs(x) < 0.00005 ? 'flat' : x > 0 ? 'up' : 'down'}` }, `${Math.abs(x) < 0.00005 ? '' : x > 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(2)}%`));
// A coin's picture, or its first letters when it has none. The address is built here from the coin's id, never taken from the data.
const noPicture = new Set();
const face = (name, c) => {
  const box = h('span', { class: 'coin' }), letters = () => box.replaceChildren(name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase());
  if (!['img', 'listed-img'].includes(c?.img) || !/^[0-9a-f]{64}$/.test(c.id) || noPicture.has(c.id)) { letters(); return box; }
  const im = h('img', { src: `https://kascov.io/${c.img}/mainnet/${c.id}?size=small`, alt: '', width: 34, height: 34, referrerpolicy: 'no-referrer' });
  im.addEventListener('error', () => { noPicture.add(c.id); letters(); }); box.append(im); return box;
};
const ago = (t) => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 1 ? 'now' : m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };

function locked(s) {
  tools.replaceChildren(); const p = pass('Password'), out = err(), b = doing('Unlock', 'go', out, async () => home(await call('unlock', { password: p.i.value })));
  onEnter(p.i, b); show(h('div', { class: 'gate' }, h('img', { src: 'icons/mark.svg', alt: '', width: 52, height: 52 }), h('h1', {}, 'Welcome back'), h('p', { class: 'dim n' }, s.me.address.slice(0, 14) + '…' + s.me.address.slice(-6))), p.el, out, b); p.i.focus();
}
// The price of KAS over 24 hours. Moving over the line reads out one moment.
function chart(line, say) {
  const W = 380, H = 92, lo = Math.min(...line.map((x) => x[1])), hi = Math.max(...line.map((x) => x[1])), t0 = line[0][0], span = line.at(-1)[0] - t0 || 1;
  const at = line.map(([t, p]) => [((t - t0) / span) * W, 10 + (1 - (p - lo) / (hi - lo || 1)) * (H - 24)]), d = at.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const rule = svg('line', { y1: 0, y2: H, class: 'rule' }), dot = svg('circle', { r: 3.5, class: 'dot' }), g = svg('g', { visibility: 'hidden' }, rule, dot);
  const el = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart ' + (line.at(-1)[1] >= line[0][1] ? 'rise' : 'fall'), role: 'img', 'aria-label': `KAS price over 24 hours, from ${coinPrice(line[0][1])} to ${coinPrice(line.at(-1)[1])}` },
    svg('defs', {}, svg('linearGradient', { id: 'fade', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, class: 's1' }), svg('stop', { offset: 1, class: 's2' }))), svg('path', { d: `${d}L${W} ${H}L0 ${H}Z`, class: 'fill' }), svg('path', { d, class: 'trace' }), g);
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W; let k = 0; at.forEach((q, i) => { if (Math.abs(q[0] - x) < Math.abs(at[k][0] - x)) k = i; }); rule.setAttribute('x1', at[k][0]); rule.setAttribute('x2', at[k][0]); dot.setAttribute('cx', at[k][0]); dot.setAttribute('cy', at[k][1]); g.setAttribute('visibility', 'visible'); say(line[k]); });
  el.addEventListener('pointerleave', () => { g.setAttribute('visibility', 'hidden'); say(null); });
  return el;
}
let tab = 'coins', turn = 0;
function home(s) {
  const mine = ++turn; let hidden = s.hidden, data = null;
  tools.replaceChildren(round('lock', 'Lock', async () => locked(await call('lock'))), round('gear', 'Settings', () => options(s)));
  const top = h('section', { class: 'hero' }), list = h('div', { class: 'list' }), out = err(), S = s.settings, veil = (t) => (hidden ? '••••' : t);
  const paint = () => {
    const w = data && worth(data), px = data?.usd;
    const label = h('span', { class: 'dim' }), read = (p) => label.replaceChildren(...(p ? [new Date(p[0]).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), ' ', h('b', { class: 'n' }, coinPrice(p[1]))] : px ? ['KAS ', h('b', { class: 'n' }, coinPrice(px)), ' ', pct(w.kasMove, 'move') || ''] : ['']));
    read(null);
    const eye = round(hidden ? 'shut' : 'eye', hidden ? 'Show amounts' : 'Hide amounts', async () => { hidden = s.hidden = !hidden; paint(); call('hide', { on: hidden }).catch(() => {}); });
    top.replaceChildren(...[h('div', { class: 'cap' }, h('span', { class: 'dim' }, 'Total worth'), eye), h('div', { class: 'total n' }, w ? veil(px ? usd(w.total) : kasText(data.kas)) : '…'),
      h('div', { class: 'moved' }, w?.total > 0 && w.move != null ? [pct(w.move), h('span', { class: 'dim n' }, veil(`${w.gain < 0 ? '−' : '+'}${usd(Math.abs(w.gain))}`) + ' in 24 hours')] : h('span', { class: 'dim' }, w ? (data.kas > 0 || w.coins.length ? '24 hour change is not available right now' : 'Add KAS to start trading') : 'Loading')),
      h('div', { class: 'line' }, label, data?.line.length > 1 && h('span', { class: 'dim' }, '24 hours')), data?.line.length > 1 ? chart(data.line, read) : h('div', { class: 'gap' })].filter(Boolean));
    const row = (name, sub, right, under, c) => h('li', {}, c ? face(name, c) : h('span', { class: 'coin' }, h('img', { src: 'icons/kaspa.svg', alt: '', width: 34, height: 34 })), h('div', {}, h('b', {}, name), h('span', { class: 'dim n' }, sub)), h('div', { class: 'r n' }, h('b', {}, right), under));
    const rows = !data ? [] : tab === 'coins' ? [row('KAS', veil(amount(data.kas)), px ? veil(usd(data.kas * px)) : '', pct(w.kasMove, 'move')), ...w.coins.map((c) => row(String(c.ticker).slice(0, 12), veil(amount(c.amount)), veil(usd(c.usd)), pct(c.change, 'move'), c))]
      : data.moves.map((m) => { const get = m.kind === 'in' || m.kind === 'sell', what = { in: 'Received', out: 'Sent', buy: 'Bought ' + String(m.ticker).slice(0, 12), sell: 'Sold ' + String(m.ticker).slice(0, 12) }[m.kind] || 'Moved'; return h('li', {}, h('span', { class: 'coin' }, icon(m.kind === 'in' ? 'down' : m.kind === 'out' ? 'up' : 'trade', 16)), h('div', {}, h('b', {}, what), h('span', { class: 'dim n' }, ago(m.t))), h('div', { class: 'r n' }, h('b', { class: get ? 'up' : '' }, veil(`${get ? '+' : '−'}${amount(Number(m.kas) || 0)} KAS`)))); });
    const pick = (k, t) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; paint(); } }, t);
    list.replaceChildren(h('div', { class: 'tabs', role: 'tablist' }, pick('coins', 'Coins'), pick('moves', 'Activity')), rows.length ? h('ul', {}, rows) : h('p', { class: 'dim none' }, !data ? 'Loading' : data.plain && tab === 'moves' ? 'Activity is not available right now.' : 'Nothing here yet.'));
  };
  const act = (n, t, f, cls = '') => h('button', { type: 'button', class: 'act ' + cls, onclick: f }, icon(n), h('span', {}, t));
  const quick = h('input', { type: 'checkbox', role: 'switch', checked: S.buys, 'aria-label': 'Buy without asking', onchange: async () => { try { home(await call('settings', { buys: quick.checked })); } catch (e) { out.textContent = e.message; quick.checked = S.buys; } } });
  document.body.classList.add('home');
  show(top, h('div', { class: 'acts' }, act('down', 'Receive', () => receive(s)), act('up', 'Send', () => sendForm(s)), act('trade', 'Trade', () => chrome.tabs.create({ url: 'https://kasdeck.onrender.com/' }), 'main')), out,
    h('section', { class: 'quick' + (S.buys ? ' on' : '') }, icon('bolt', 17), h('div', {}, h('b', {}, 'Buy without asking'), h('span', { class: 'dim n' }, S.buys ? `${kas(s.spent)} of ${S.perDay.toLocaleString('en-US')} KAS used today` : 'Off, every buy asks first')), h('label', { class: 'sw' }, quick), S.buys && h('progress', { class: 'bar', max: S.perDay, value: Math.min(S.perDay, Number(s.spent) / 1e8), 'aria-label': 'Used of the 24 hour limit' })), list);
  paint();
  call('last').then((d) => { if (d && !data && mine === turn) { data = d; paint(); } }).catch(() => {});
  const fresh = () => call('worth').then((d) => { if (mine === turn) { out.textContent = ''; data = d; paint(); } }, (e) => { if (mine === turn) out.textContent = e.message; });
  fresh(); clearInterval(home.timer); home.timer = setInterval(() => (mine === turn ? fresh() : clearInterval(home.timer)), 30_000);
}
const kasText = (n) => amount(n) + ' KAS';
// Every page behind the front one has the same head: a way back and its name.
const inner = (s, title) => { turn++; document.body.classList.remove('home'); tools.replaceChildren(); return h('div', { class: 'top' }, round('back', 'Back', () => (s.live ? call('state').then((x) => (x.live ? home(x) : locked(x))) : home(s))), h('h1', {}, title)); };
function receive(s) {
  const m = qr(s.me.address), d = m.flatMap((r, y) => r.map((v, x) => (v ? `M${x} ${y}h1v1h-1z` : ''))).join('');
  show(inner(s, 'Receive'), h('div', { class: 'qr' }, svg('svg', { viewBox: '-3 -3 43 43', role: 'img', 'aria-label': 'Your address as a QR code' }, svg('path', { d }))), h('div', { class: 'card' }, address(s.me.address)), h('p', { class: 'dim' }, 'Only send KAS and Kaspa coins to this address. Start with a small amount.'));
}
function options(s) {
  const S = s.settings, out = err(), change = async (set, undo) => { out.textContent = ''; try { options(await call('settings', set)); } catch (e) { out.textContent = e.message; undo?.(); } };
  const num = (k, label) => { const i = h('input', { type: 'number', min: 1, value: S[k], inputmode: 'decimal', onchange: () => change({ [k]: i.value }, () => { i.value = S[k]; }) }); return h('label', { class: 'f' }, label, i); };
  const lockSel = h('select', { onchange: () => change({ lock: Number(lockSel.value) }) }, [[15, 'After 15 minutes'], [60, 'After 1 hour'], [240, 'After 4 hours'], [0, 'When the browser closes']].map(([v, t]) => h('option', { value: v }, t))); lockSel.value = S.lock;
  show(inner(s, 'Settings'), out,
    h('section', { class: 'card' }, sw('Buy without asking', 'Quick buys on Kasdeck go through at once, up to your limits.', S.buys, (v) => change({ buys: v })), S.buys && h('div', { class: 'row' }, num('perTrade', 'One buy, KAS'), num('perDay', '24 hours, KAS')), S.buys && h('p', { class: 'dim n' }, `${kas(s.spent)} of ${S.perDay.toLocaleString('en-US')} KAS used in the last 24 hours`)),
    h('section', { class: 'card' }, sw('Sell without asking', 'Sells on Kasdeck go through at once. There is no limit on size, so a hacked Kasdeck page could sell your coins at a bad price. The KAS would still come to you.', S.sells, (v) => change({ sells: v }))),
    h('section', { class: 'card' }, h('label', { class: 'f' }, 'Lock by itself', lockSel)),
    s.sites.length > 0 && h('section', { class: 'card' }, h('h2', {}, 'Connected sites'), s.sites.map((o) => h('div', { class: 'addr' }, h('span', {}, o.replace(/^https?:\/\//, '')), h('button', { type: 'button', class: 'btn mini', onclick: async () => options(await call('forget', { origin: o })) }, 'Disconnect')))),
    s.log.length > 0 && h('section', { class: 'card' }, h('h2', {}, 'Signed without asking'), h('ul', { class: 'log n' }, s.log.slice(0, 5).map((x) => h('li', {}, h('span', { class: 'dim' }, new Date(x.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })), h('span', {}, x.kind === 'buy' ? `Buy, ${kas(x.k)} KAS` : 'Sell'))))),
    h('button', { type: 'button', class: 'btn', onclick: () => more(s) }, 'Recovery phrase and removal'));
}
function sendForm(s) {
  const to = h('input', { type: 'text', placeholder: 'kaspa:…', spellcheck: 'false', autocomplete: 'off' }), amt = h('input', { type: 'text', inputmode: 'decimal', placeholder: '0.00' }), out = err(); let max = false;
  amt.addEventListener('input', () => { max = false; });
  const next = doing('Review', 'go', out, async () => { const a = to.value.trim(), amount = max ? 'max' : amt.value; if (!scriptOf(a)) throw new Error('That is not a valid Kaspa address.'); const p = await call('plan', { dest: a, amount }); review(s, a, amount, p); }); onEnter(amt, next);
  show(inner(s, 'Send KAS'), h('label', { class: 'f' }, 'To', to), h('label', { class: 'f' }, 'Amount in KAS', h('div', { class: 'with' }, amt, h('button', { type: 'button', class: 'btn mini', onclick: () => { max = true; amt.value = 'Everything'; } }, 'Max'))), out, next); to.focus();
}
function review(s, to, amount, p) {
  const w = pass('Password'), out = err(), b = doing('Send now', 'go', out, async () => { const id = await call('send', { dest: to, amount, password: w.i.value, sends: p.sends, fee: p.fee }); show(inner(s, 'Sent'), h('p', { class: 'dim' }, `${kas(p.sends, 8)} KAS is on its way.`), h('div', { class: 'box' }, id)); });
  onEnter(w.i, b); show(inner(s, 'Check before you send'), h('div', { class: 'card' }, h('dl', {}, h('dt', {}, 'Amount'), h('dd', { class: 'n' }, kas(p.sends, 8) + ' KAS'), h('dt', {}, 'Network fee'), h('dd', { class: 'n' }, kas(p.fee, 8) + ' KAS')), h('div', { class: 'dest' }, h('span', { class: 'dim' }, 'To'), h('span', { class: 'n' }, to))), h('p', { class: 'dim' }, 'A payment cannot be undone.'), w.el, out, b); w.i.focus();
}
function more(s) {
  const w = pass('Password'), out = err();
  show(inner(s, 'Recovery phrase'), h('p', { class: 'dim' }, 'Only show the words when you are alone. Nobody from Kasdeck will ever ask for them.'), w.el, out,
    doing('Show my recovery phrase', 'go', out, async () => { const ph = await call('reveal', { password: w.i.value }); show(inner(s, 'Your recovery phrase'), h('ol', { class: 'words' }, ph.split(' ').map((x) => h('li', {}, h('span', {}, x))))); }),
    h('section', { class: 'card' }, h('h2', {}, 'Remove this wallet'), h('p', { class: 'dim' }, 'Deletes the wallet from this browser. Without your written words, the money in it is gone for good.'), doing('Remove this wallet', 'btn down', out, async () => { if (!confirm('Remove this wallet from this browser? You need your written recovery phrase to get it back.')) return; await call('remove', { password: w.i.value }); location.reload(); }))); w.i.focus();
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
