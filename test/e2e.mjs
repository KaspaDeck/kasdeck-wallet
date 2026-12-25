// Drives the real extension in a separate, empty Chrome profile with a throwaway wallet. No money, nothing is ever sent.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { l1 } from './vendor/braid.js';
import { SUFFIX } from '../ext/lib/router.js';
import { hashHex, hex, le, schnorr, unhex, hash, text } from '../ext/lib/bytes.js';
import { readTx, sighash } from '../ext/lib/tx.js';
import { lastPush, lnum } from '../ext/lib/script.js';
import { gunzipSync } from 'node:zlib';
const EXT = new URL('../ext', import.meta.url).pathname, SHOTS = process.argv[2], SITE = 'http://localhost:4321/', PW = 'a throwaway password';
const c = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', '--no-first-run', '--no-default-browser-check', '--window-size=1280,900', `--user-data-dir=${mkdtempSync(join(tmpdir(), 'kdw-'))}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
let n = 0, buf = ''; const wait = new Map(), errors = [];
c.stdio[4].on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\0')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](new Error(m.error.message)) : w[0](m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || '')); } });
const cdp = (method, params = {}, sessionId) => new Promise((a, b) => { const id = ++n; wait.set(id, [a, b]); c.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what, ms = 12000) => { const t = Date.now(); for (;;) { const v = await f().catch(() => null); if (v) return v; if (Date.now() - t > ms) throw new Error('Waited too long for ' + what); await nap(60); } };
const attach = async (targetId) => { const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true }); await cdp('Runtime.enable', {}, s); await cdp('Log.enable', {}, s).catch(() => {});
  const ev = async (e) => { const r = await cdp('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }, s); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.exception?.value || r.exceptionDetails.text); return r.result.value; };
  return { id: targetId, s, ev, text: () => ev('document.body.innerText'), click: (t) => until(() => ev(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(t)}&&!b.disabled&&!b.hidden);if(!b)return false;b.click();return true})()`), 'button ' + t),
    fill: (sel, v, i = 0) => ev(`(()=>{const e=document.querySelectorAll(${JSON.stringify(sel)})[${i}];e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));return true})()`),
    shot: async (name, w, hh) => { await cdp('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 2, mobile: false }, s); await nap(150); writeFileSync(join(SHOTS, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' }, s)).data, 'base64')); await cdp('Emulation.clearDeviceMetricsOverride', {}, s); } }; };
const page = async (url) => attach((await cdp('Target.createTarget', { url })).targetId);
const windows = async () => (await cdp('Target.getTargets')).targetInfos.filter((t) => t.url.includes('app.html?ask='));
const popup = async () => attach((await until(async () => (await windows())[0], 'the question window')).targetId);
const ok = (t) => console.log('✓', t);
try {
  const { id } = await cdp('Extensions.loadUnpacked', { path: EXT }), app = `chrome-extension://${id}/app.html`;
  /* setting up */
  const p = await page(app + '?setup'); await until(async () => (await p.text()).includes('Create a new wallet'), 'setup'); await p.shot('1-start', 560, 460);
  await p.click('Create a new wallet'); assert.ok(await p.ev(`document.querySelector('.go').disabled`)); await p.shot('2-words-hidden', 560, 700);
  await p.click('Show the words'); const list = await p.ev(`[...document.querySelectorAll('.words span')].map(x=>x.textContent)`); assert.equal(list.length, 24); await p.click('I wrote them down');
  await p.fill('input', 'wrong', 0); await p.click('Continue'); await until(async () => (await p.text()).includes('do not match'), 'wrong word message');
  const at = await p.ev(`[...document.querySelectorAll('label')].map(l=>+l.textContent.match(/\\d+/)[0]-1)`); for (const [i, k] of at.entries()) await p.fill('input', list[k], i); await p.click('Continue');
  await until(async () => (await p.text()).includes('Choose a password'), 'password'); await p.fill('input', 'short', 0); await p.click('Continue'); assert.match(await p.text(), /at least 10/);
  await p.fill('input', PW, 0); await p.fill('input', PW, 1); await p.click('Continue'); await until(async () => (await p.text()).includes('Set your limits'), 'limits'); await p.shot('3-limits', 560, 520);
  await p.click('Finish'); await until(async () => (await p.text()).includes('Your wallet is ready'), 'ready'); await p.shot('4-ready', 560, 420);
  const addr = await p.ev(`document.querySelector('.addr span').textContent`), pk = l1.decodeAddress(addr).pk ?? l1.decodeAddress(addr).payload ?? hex(l1.decodeAddress(addr).hash ?? []); ok('wallet created ' + addr.slice(0, 14) + '…');
  const store = await p.ev(`(async()=>JSON.stringify(await chrome.storage.local.get()))()`); assert.ok(!store.includes(list.slice(0, 3).join(' ')) && !store.includes('"sk"')); ok('nothing readable is saved on disk');
  const mePk = JSON.parse(store).me.pk;
  /* the site */
  const w = await page(SITE); await until(() => w.ev('!!window.kasdeck?.isKasdeck'), 'window.kasdeck'); await nap(2500);
  assert.deepEqual(await w.ev('kasdeck.getAccounts()'), []); await assert.rejects(w.ev('kasdeck.getPublicKey()'), /Connect/); ok('an unconnected site learns nothing');
  await w.ev(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelector('#wallet').click()`); await until(async () => (await w.text()).includes('Kasdeck Wallet'), 'wallet list'); await nap(300); await w.ev(`document.querySelectorAll('dialog[open]').forEach(d=>d.close());document.querySelector('#wallet').click()`); await nap(700); await w.shot('5-site-connect', 1280, 800);
  await w.ev(`[...document.querySelectorAll('.wrow')].find(b=>b.textContent.includes('Kasdeck Wallet')).click()`); let q = await popup(); await until(async () => (await q.text()).includes('Connect to localhost'), 'connect question'); await q.shot('6-connect', 400, 520); await q.click('Connect');
  await until(() => w.ev(`document.querySelector('#wallet').title.includes('Kasdeck Wallet connected')`), 'connected'); ok('Kasdeck connects to it');
  /* trades made for this wallet */
  const swap = (name) => { const s = JSON.parse(readFileSync(new URL(`./samples/${name}.json`, import.meta.url))), OLD = 'b4f47d2fd2f8bc8106dd50b9b74fd219f2e0520bb95c196d69883d8da125913a', p0 = s.tx.payload, st = p0.slice(204, -8), was = l1.p2sh('6b' + st + SUFFIX), now = st.replaceAll(OLD, mePk), b = p0.slice(0, 204) + now;
    const tx = JSON.parse(JSON.stringify(s.tx).replaceAll(OLD, mePk).replaceAll(was, l1.p2sh('6b' + now + SUFFIX)).replaceAll('kaspa:qz60glf06tuteqgxm4gtnd606gvl9czjpwu4cxtddxyrmrdpykgn5avljl666', addr)); tx.payload = b + hashHex(b).slice(0, 8); return tx; };
  const buy = swap('buy'), J = (x) => JSON.stringify(JSON.stringify(x));
  const sign = (tx, k = [0]) => w.ev(`kasdeck.signPskt({txJsonString:${J(tx)},options:{signInputs:${JSON.stringify(k.map((index) => ({ index, sighashType: 1 })))}}})`);
  const right = (o, tx, i = 0) => { const m = /^41([0-9a-f]{128})01$/.exec(JSON.parse(o).inputs[i].signatureScript); return m && schnorr.verify(unhex(m[1]), sighash(readTx(JSON.stringify(tx)), i), unhex(mePk)); };
  const t0 = Date.now(), done = await sign(buy), ms = Date.now() - t0; assert.ok(right(done, buy)); assert.equal((await windows()).length, 0); ok(`a 25 KAS buy is signed with no question, in ${ms} ms`);
  const h0 = hex(sighash(readTx(JSON.stringify(buy)), 0));
  assert.ok(await w.ev(`(async()=>{const {walletSigner}=await import('/vendor/braid.js');const s=walletSigner({type:'kasware',provider:kasdeck});await s.connect();const r=await s.signDeposit({userPublicKey:'${mePk}',network:'mainnet',walletJson:${J(buy)},signInputs:[0],sighashes:{0:'${h0}'}});return JSON.stringify(r).length>100})()`)); assert.equal((await windows()).length, 0); ok('the trading toolkit accepts the signature');
  /* a direct KRON buy, rewritten to belong to this wallet */
  const mineNow = (f) => { const o = JSON.parse(gunzipSync(readFileSync(new URL(`./samples/kron-${f}.json.gz`, import.meta.url)))); let j = JSON.stringify(o.tx), have = 0n; const code = lastPush(o.tx.inputs[1].signatureScript).slice(92), swapNote = (r) => { j = j.replaceAll(hashHex(r), hashHex(r.replaceAll(o.pk, mePk))); };
    for (const x of o.tx.inputs.slice(2)) { const r = lastPush(x.signatureScript); if (r.startsWith('20' + o.pk)) { have += lnum(r.slice(72, 88)); swapNote(r); } } swapNote('20' + o.pk + '010308' + hex(le(have + BigInt(o.minOut), 8)) + '0100' + code); return { tx: JSON.parse(j.replaceAll(o.pk, mePk)), at: o.signInputs }; };
  for (const f of ['pool-buy', 'curve-buy']) { const k = mineNow(f), t1 = Date.now(), o = await sign(k.tx, k.at); assert.ok(right(o, k.tx, k.at[0])); assert.equal((await windows()).length, 0); ok(`a direct KRON ${f.split('-')[0]} buy is signed with no question, in ${Date.now() - t1} ms`); }
  await p.ev(`chrome.storage.local.set({log:[{t:Date.now(),k:'5000000000',kind:'buy'}]})`);
  /* a thief on the page */
  const thief = structuredClone(buy); thief.outputs[0].scriptPublicKey = '000020' + '11'.repeat(32) + 'ac';
  let r = sign(thief).then(() => 'signed', (e) => e.message); q = await popup(); await until(async () => (await q.text()).includes('Approve this trade?'), 'warning'); await q.shot('7-warning', 400, 460); await q.click('No'); assert.match(await r, /You said no/); ok('a payment to a stranger stops and asks');
  r = Promise.all(Array.from({ length: 25 }, () => sign(buy).then(() => 1, () => 0))); q = await popup(); await until(async () => (await q.text()).includes('24 hours'), 'daily limit'); await cdp('Target.closeTarget', { targetId: q.id }); const passed = (await r).reduce((a, x) => a + x, 0); assert.equal(passed, 18); ok('25 buys at once: exactly 18 more fit in the 500 KAS limit, then it asks; closing the window means no');
  await p.ev(`chrome.runtime.sendMessage({to:'wallet',op:'settings',perDay:5000,perTrade:20})`); r = sign(buy); q = await popup(); await until(async () => (await q.text()).includes('Approve this buy?'), 'big buy'); await q.shot('8-over-limit', 400, 460); await q.click('Approve'); assert.ok(right(await r, buy)); ok('a buy over the limit works after one click');
  /* sells */
  const sellTx = JSON.parse(readFileSync(new URL('./samples/sell.json', import.meta.url)));
  assert.ok(sellTx.signInputs.length); await assert.rejects(w.ev(`kasdeck.signPskt({txJsonString:'{}',options:{signInputs:[{index:0}]}})`), /could not be read/); await assert.rejects(sign(buy, [7]), /clearly/); ok('garbage is refused');
  /* messages, locking */
  r = w.ev(`kasdeck.signMessage('hello')`); q = await popup(); await until(async () => (await q.text()).includes('hello'), 'message'); await q.click('Approve'); assert.ok(schnorr.verify(unhex(await r), hash(text('hello'), 'PersonalMessageSigningHash'), unhex(mePk))); ok('messages always ask');
  await p.ev(`chrome.runtime.sendMessage({to:'wallet',op:'settings',perTrade:100})`); await p.ev(`chrome.runtime.sendMessage({to:'wallet',op:'lock'})`); r = sign(buy); q = await popup(); await until(async () => (await q.text()).includes('Unlock and approve'), 'locked question'); await q.shot('9-locked', 400, 520);
  await q.fill('input', 'not the password'); await q.click('Unlock and approve'); await until(async () => (await q.text()).includes('Wrong password'), 'wrong password'); await q.fill('input', PW); await q.click('Unlock and approve'); assert.ok(right(await r, buy)); ok('when locked it asks for the password, and a wrong one is refused');
  /* who may talk to it */
  const evil = await page('http://localhost:4321/index.html'); await nap(600); const ctx = await evil.ev(`typeof chrome!=='undefined'&&!!chrome.runtime?.sendMessage`); assert.ok(!ctx); const other = await page('https://example.com/'); await nap(1200); assert.equal(await other.ev('typeof window.kasdeck'), 'undefined'); ok('other websites do not see the wallet');
  await w.ev('location.reload()'); await until(() => w.ev(`document.querySelector('#wallet')?.title.includes('Kasdeck Wallet connected')`), 'reconnect', 15000); ok('stays connected after a refresh');
  /* panel */
  const h = await page(app); await until(async () => /KAS used in the last/.test(await h.text()), 'panel'); await until(async () => /\d KAS/.test(await h.ev(`document.querySelector('.big').innerText`)), 'balance'); await h.shot('10-panel', 380, 900);
  await h.click('Send'); await h.fill('input', 'kaspa:qwrong', 0); await h.fill('input', '1', 1); await h.click('Review'); await until(async () => (await h.text()).includes('not a valid Kaspa address'), 'bad address'); await h.fill('input', addr, 0); await h.click('Review'); await until(async () => (await h.text()).includes('do not have that much'), 'no money').catch(async (e) => { throw new Error(e.message + ' | on screen: ' + await h.text()); }); await h.shot('11-send', 380, 520); await h.click('Back');
  /* sending, with a pretend network: the reply is made up here and the payment is only caught, never sent */
  const worker = async () => attach((await until(async () => (await cdp('Target.getTargets')).targetInfos.find((t) => t.type === 'service_worker' && t.url.includes(id)), 'worker')).targetId);
  const sw = await worker(); await sw.ev(`globalThis.real=fetch;globalThis.caught=null;globalThis.fetch=async(u,o)=>{const j=(x)=>new Response(JSON.stringify(x));if(u.endsWith('/utxos'))return j([{outpoint:{transactionId:'${'ab'.repeat(32)}',index:0},utxoEntry:{amount:'5000000000',scriptPublicKey:{scriptPublicKey:'20${mePk}ac'},isCoinbase:false}}]);if(u.endsWith('/transactions')){caught=o.body;return j({transactionId:'${'cd'.repeat(32)}'})}if(u.endsWith('/balance'))return j({balance:5000000000});return j({priorityBucket:{feerate:100}})};true`);
  await h.click('Send'); await h.fill('input', addr, 0); await h.fill('input', '12.5', 1); await h.click('Review'); await until(async () => (await h.text()).includes('Check before you send'), 'review'); await h.shot('12-review', 380, 520);
  await h.fill('input', 'wrong password'); await h.click('Send now'); await until(async () => (await h.text()).includes('Wrong password'), 'send password'); assert.equal(await sw.ev('caught'), null);
  await h.fill('input', PW); await h.click('Send now'); await until(async () => (await h.text()).includes('is on its way'), 'sent'); const paid = JSON.parse(await sw.ev('caught')).transaction; assert.equal(paid.outputs[0].amount, 1250000000); assert.ok(paid.outputs[1].amount > 3749000000 && paid.outputs[1].amount < 3750000000); assert.match(paid.inputs[0].signatureScript, /^41[0-9a-f]{128}01$/); ok('sending needs the password and builds the right payment'); await sw.ev('globalThis.fetch=real;true');
  await h.click('Back'); await cdp('Target.closeTarget', { targetId: sw.id }); await nap(500); assert.ok(right(await sign(buy), buy)); assert.equal((await windows()).length, 0); ok('still quick after the browser puts the wallet to sleep');
  await p.ev(`chrome.storage.session.get('live').then(({live})=>chrome.storage.session.set({live:{...live,until:1}}))`); assert.equal(await p.ev(`chrome.runtime.sendMessage({to:'wallet',op:'state'}).then(r=>r.result.live)`), false); await p.ev(`chrome.runtime.sendMessage({to:'wallet',op:'unlock',password:${JSON.stringify(PW)}})`); ok('locks itself when the time is up');
  await h.click('Recovery & more'); await h.fill('input', PW); await h.click('Show my recovery phrase'); await until(async () => (await h.text()).includes('Your recovery phrase'), 'phrase'); assert.deepEqual(await h.ev(`[...document.querySelectorAll('.words span')].map(x=>x.textContent)`), list); ok('send checks and recovery phrase work');
  await h.click('Back'); await h.click('Disconnect'); await until(() => w.ev(`document.querySelector('#wallet').title==='Connect wallet'`), 'site notices'); ok('disconnecting in the wallet disconnects the site');
  console.log('page errors:', [...new Set(errors)].filter((e) => !/Waited/.test(e)).slice(0, 10));
} catch (e) { console.log('✗ FAILED', e.stack); console.log(errors.slice(0, 10)); process.exitCode = 1; } finally { await cdp('Browser.close').catch(() => {}); setTimeout(() => { c.kill(); process.exit(); }, 1500); }
